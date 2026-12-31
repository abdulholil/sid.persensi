import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ensureSqliteOptimized, prisma } from "./prisma";
import {
  getMimeFromFilename,
  listLocalUploadKeys,
  resolveUploadTargetPath,
  UPLOAD_ROOT,
  type UploadFolder,
} from "./storage";

const DRIVE_API = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const SYNC_STATE_PATH = path.resolve(process.cwd(), "storage", "gdrive-sync-state.json");
const UPLOAD_FOLDERS: UploadFolder[] = ["selfies", "leaves", "reports", "logos"];

interface DriveConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  folderId: string | null;
  folderName: string;
  autoSync: boolean;
}

export interface DriveSyncState {
  lastSyncAt: string | null;
  lastRestoreAt: string | null;
  lastError: string | null;
  rootFolderId: string | null;
  rootFolderUrl: string | null;
  lastUploadedFiles: number;
  lastSkippedFiles: number;
}

interface DriveFileMeta {
  id: string;
  name: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

let cachedToken: { accessToken: string; expiresAtMs: number } | null = null;
let cachedFolderTree: {
  rootId: string;
  databaseId: string;
  uploadsId: string;
  subFolders: Record<UploadFolder, string>;
} | null = null;
let activeSyncPromise: Promise<MigrationResult> | null = null;
let autoSyncTimer: ReturnType<typeof setTimeout> | null = null;

export function getDriveConfig(): DriveConfig {
  return {
    clientId: (process.env.GOOGLE_DRIVE_CLIENT_ID || "").trim(),
    clientSecret: (process.env.GOOGLE_DRIVE_CLIENT_SECRET || "").trim(),
    refreshToken: (process.env.GOOGLE_DRIVE_REFRESH_TOKEN || "").trim(),
    folderId: (process.env.GOOGLE_DRIVE_FOLDER_ID || "").trim() || null,
    folderName: (process.env.GOOGLE_DRIVE_FOLDER_NAME || "SiPresensi-Banten-DB").trim(),
    autoSync: process.env.GOOGLE_DRIVE_AUTO_SYNC === "true",
  };
}

export function isGoogleDriveConfigured(): boolean {
  const cfg = getDriveConfig();
  return Boolean(cfg.clientId && cfg.clientSecret && cfg.refreshToken);
}

export function resolveSqliteDbPath(): string {
  const url = process.env.DATABASE_URL || "file:./dev.db";
  let filePath = url.replace(/^file:/, "");
  // Prisma resolves relative SQLite paths relative to prisma/ directory
  if (!path.isAbsolute(filePath)) {
    const inPrisma = path.resolve(process.cwd(), "prisma", filePath);
    if (fs.existsSync(inPrisma) || filePath.startsWith("./")) {
      return inPrisma;
    }
    return path.resolve(process.cwd(), filePath);
  }
  return filePath;
}

export function readSyncState(): DriveSyncState {
  try {
    if (fs.existsSync(SYNC_STATE_PATH)) {
      return JSON.parse(fs.readFileSync(SYNC_STATE_PATH, "utf8")) as DriveSyncState;
    }
  } catch {
    // Abaikan file state korup
  }
  return {
    lastSyncAt: null,
    lastRestoreAt: null,
    lastError: null,
    rootFolderId: null,
    rootFolderUrl: null,
    lastUploadedFiles: 0,
    lastSkippedFiles: 0,
  };
}

function writeSyncState(partial: Partial<DriveSyncState>) {
  try {
    const next = { ...readSyncState(), ...partial };
    fs.mkdirSync(path.dirname(SYNC_STATE_PATH), { recursive: true });
    fs.writeFileSync(SYNC_STATE_PATH, JSON.stringify(next, null, 2), "utf8");
  } catch {
    // Non-fatal
  }
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAtMs) {
    return cachedToken.accessToken;
  }
  const cfg = getDriveConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) {
    throw new Error(
      "Kredensial OAuth2 Google Drive belum lengkap di .env.local (GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET, GOOGLE_DRIVE_REFRESH_TOKEN)."
    );
  }

  const body = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    refresh_token: cfg.refreshToken,
    grant_type: "refresh_token",
  });

  const res = await fetch(OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const json = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new Error(
      `Gagal mendapatkan token OAuth2 Google Drive: ${json.error_description || json.error || res.statusText}`
    );
  }

  const ttlMs = Math.max(60, (json.expires_in ?? 3600) - 60) * 1000;
  cachedToken = {
    accessToken: json.access_token,
    expiresAtMs: Date.now() + ttlMs,
  };
  return cachedToken.accessToken;
}

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    // Refresh token sekali jika kedaluwarsa
    cachedToken = null;
    const freshToken = await getAccessToken();
    headers.set("Authorization", `Bearer ${freshToken}`);
    return fetch(url, { ...init, headers });
  }
  return res;
}

function escapeDriveQuery(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

async function findFolder(name: string, parentId?: string): Promise<string | null> {
  const parentClause = parentId ? `'${escapeDriveQuery(parentId)}' in parents and ` : `'root' in parents and `;
  const q = `${parentClause}name = '${escapeDriveQuery(name)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=1`;
  const res = await driveFetch(url);
  if (!res.ok) {
    throw new Error(`Drive API error (${res.status}): ${await res.text()}`);
  }
  const data = (await res.json()) as { files?: Array<{ id: string }> };
  return data.files?.[0]?.id ?? null;
}

async function createFolder(name: string, parentId?: string): Promise<string> {
  const metadata: { name: string; mimeType: string; parents?: string[] } = {
    name,
    mimeType: "application/vnd.google-apps.folder",
  };
  if (parentId) metadata.parents = [parentId];

  const res = await driveFetch(`${DRIVE_API}/files?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(metadata),
  });
  if (!res.ok) {
    throw new Error(`Gagal membuat folder '${name}' di Google Drive: ${await res.text()}`);
  }
  const json = (await res.json()) as { id: string };
  return json.id;
}

async function findOrCreateFolder(name: string, parentId?: string): Promise<string> {
  const existing = await findFolder(name, parentId);
  if (existing) return existing;
  return createFolder(name, parentId);
}

export async function ensureDriveFolders() {
  if (cachedFolderTree) return cachedFolderTree;
  const cfg = getDriveConfig();
  const rootId = cfg.folderId || (await findOrCreateFolder(cfg.folderName));
  const [databaseId, uploadsId] = await Promise.all([
    findOrCreateFolder("database", rootId),
    findOrCreateFolder("uploads", rootId),
  ]);
  const [selfiesId, leavesId, reportsId, logosId] = await Promise.all([
    findOrCreateFolder("selfies", uploadsId),
    findOrCreateFolder("leaves", uploadsId),
    findOrCreateFolder("reports", uploadsId),
    findOrCreateFolder("logos", uploadsId),
  ]);

  cachedFolderTree = {
    rootId,
    databaseId,
    uploadsId,
    subFolders: {
      selfies: selfiesId,
      leaves: leavesId,
      reports: reportsId,
      logos: logosId,
    },
  };
  return cachedFolderTree;
}

async function listFilesInFolder(folderId: string): Promise<DriveFileMeta[]> {
  const files: DriveFileMeta[] = [];
  let pageToken: string | undefined;

  do {
    const q = `'${escapeDriveQuery(folderId)}' in parents and trashed = false`;
    const params = new URLSearchParams({
      q,
      fields: "nextPageToken,files(id,name,size,modifiedTime,webViewLink)",
      pageSize: "200",
    });
    if (pageToken) params.set("pageToken", pageToken);

    const res = await driveFetch(`${DRIVE_API}/files?${params.toString()}`);
    if (!res.ok) {
      throw new Error(`Gagal membaca daftar file Drive: ${await res.text()}`);
    }
    const data = (await res.json()) as {
      files?: DriveFileMeta[];
      nextPageToken?: string;
    };
    if (data.files) files.push(...data.files);
    pageToken = data.nextPageToken;
  } while (pageToken);

  return files;
}

async function upsertFileInFolder(
  name: string,
  folderId: string,
  buffer: Buffer,
  mimeType: string,
  existingId?: string
): Promise<DriveFileMeta> {
  if (existingId) {
    const res = await driveFetch(
      `${DRIVE_UPLOAD_API}/files/${existingId}?uploadType=media&fields=id,name,size,modifiedTime,webViewLink`,
      {
        method: "PATCH",
        headers: { "Content-Type": mimeType },
        body: new Uint8Array(buffer),
      }
    );
    if (!res.ok) {
      throw new Error(`Gagal memperbarui '${name}' di Drive: ${await res.text()}`);
    }
    return (await res.json()) as DriveFileMeta;
  }

  const boundary = `sipresensi_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metaJson = JSON.stringify({ name, parents: [folderId] });
  const head = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metaJson}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    "utf8"
  );
  const tail = Buffer.from(`\r\n--${boundary}--`, "utf8");
  const body = Buffer.concat([head, buffer, tail]);

  const res = await driveFetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,size,modifiedTime,webViewLink`,
    {
      method: "POST",
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body: new Uint8Array(body),
    }
  );
  if (!res.ok) {
    throw new Error(`Gagal mengunggah '${name}' ke Drive: ${await res.text()}`);
  }
  return (await res.json()) as DriveFileMeta;
}

async function downloadFileBuffer(fileId: string): Promise<Buffer> {
  const res = await driveFetch(`${DRIVE_API}/files/${fileId}?alt=media`);
  if (!res.ok) {
    throw new Error(`Gagal mengunduh file Drive (${res.status}): ${await res.text()}`);
  }
  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}

/** Buat snapshot SQLite konsisten menggunakan VACUUM INTO agar aman walau mode WAL aktif. */
export async function createSqliteSnapshotBuffer(): Promise<Buffer> {
  await ensureSqliteOptimized();
  const tempPath = path.join(
    os.tmpdir(),
    `sipresensi-snapshot-${Date.now()}-${Math.random().toString(36).slice(2)}.db`
  );
  try {
    const escaped = tempPath.replace(/\\/g, "/").replace(/'/g, "''");
    await prisma.$executeRawUnsafe(`VACUUM INTO '${escaped}';`);
    return await fs.promises.readFile(tempPath);
  } finally {
    await fs.promises.unlink(tempPath).catch(() => {});
  }
}

/** Ekspor seluruh 7 tabel Prisma menjadi JSON terstruktur untuk arsip/inspeksi di Drive. */
export async function exportDatabaseJsonBuffer(): Promise<{
  buffer: Buffer;
  counts: Record<string, number>;
}> {
  const [
    institutionSettings,
    locationPosts,
    users,
    schedules,
    attendances,
    leaveRequests,
    taskReports,
  ] = await Promise.all([
    prisma.institutionSettings.findMany(),
    prisma.locationPost.findMany(),
    prisma.user.findMany(),
    prisma.schedule.findMany(),
    prisma.attendance.findMany(),
    prisma.leaveRequest.findMany(),
    prisma.taskReport.findMany(),
  ]);

  const counts = {
    institutionSettings: institutionSettings.length,
    locationPosts: locationPosts.length,
    users: users.length,
    schedules: schedules.length,
    attendances: attendances.length,
    leaveRequests: leaveRequests.length,
    taskReports: taskReports.length,
  };

  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    counts,
    data: {
      institutionSettings,
      locationPosts,
      users,
      schedules,
      attendances,
      leaveRequests,
      taskReports,
    },
  };

  return {
    buffer: Buffer.from(JSON.stringify(payload, null, 2), "utf8"),
    counts,
  };
}

export interface MigrationResult {
  ok: boolean;
  syncedAt: string;
  rootFolderId: string;
  rootFolderUrl: string;
  dbSizeBytes: number;
  jsonSizeBytes: number;
  counts: Record<string, number>;
  uploadsUploaded: number;
  uploadsSkipped: number;
}

/** Migrasi / sinkronisasi penuh database SQLite, backup JSON, dan seluruh file upload ke Google Drive. */
export async function migrateAllToGoogleDrive(): Promise<MigrationResult> {
  if (activeSyncPromise) return activeSyncPromise;

  activeSyncPromise = (async () => {
    try {
      const folders = await ensureDriveFolders();
      const [dbBuf, jsonExport, dbFiles, localKeys] = await Promise.all([
        createSqliteSnapshotBuffer(),
        exportDatabaseJsonBuffer(),
        listFilesInFolder(folders.databaseId),
        listLocalUploadKeys(),
      ]);

      const dbByName = new Map(dbFiles.map((f) => [f.name, f]));

      await Promise.all([
        upsertFileInFolder(
          "sipresensi-dev.db",
          folders.databaseId,
          dbBuf,
          "application/x-sqlite3",
          dbByName.get("sipresensi-dev.db")?.id
        ),
        upsertFileInFolder(
          "sipresensi-backup.json",
          folders.databaseId,
          jsonExport.buffer,
          "application/json",
          dbByName.get("sipresensi-backup.json")?.id
        ),
      ]);

      let uploadsUploaded = 0;
      let uploadsSkipped = 0;

      // Sinkronkan file upload per folder (skip jika sudah ada di Drive dengan ukuran sama)
      for (const folder of UPLOAD_FOLDERS) {
        const folderKeys = localKeys.filter((k) => k.startsWith(`${folder}/`));
        if (folderKeys.length === 0) continue;

        const remoteFiles = await listFilesInFolder(folders.subFolders[folder]);
        const remoteMap = new Map(remoteFiles.map((f) => [f.name, f]));

        for (const relKey of folderKeys) {
          const filename = relKey.slice(folder.length + 1);
          const fullPath = resolveUploadTargetPath(relKey);
          if (!fullPath || !fs.existsSync(fullPath)) continue;

          const stat = await fs.promises.stat(fullPath);
          const existing = remoteMap.get(filename);
          if (existing && Number(existing.size) === stat.size) {
            uploadsSkipped++;
            continue;
          }

          const fileBuf = await fs.promises.readFile(fullPath);
          await upsertFileInFolder(
            filename,
            folders.subFolders[folder],
            fileBuf,
            getMimeFromFilename(filename),
            existing?.id
          );
          uploadsUploaded++;
        }
      }

      const syncedAt = new Date().toISOString();
      const rootFolderUrl = `https://drive.google.com/drive/folders/${folders.rootId}`;
      writeSyncState({
        lastSyncAt: syncedAt,
        lastError: null,
        rootFolderId: folders.rootId,
        rootFolderUrl,
        lastUploadedFiles: uploadsUploaded,
        lastSkippedFiles: uploadsSkipped,
      });

      return {
        ok: true,
        syncedAt,
        rootFolderId: folders.rootId,
        rootFolderUrl,
        dbSizeBytes: dbBuf.length,
        jsonSizeBytes: jsonExport.buffer.length,
        counts: jsonExport.counts,
        uploadsUploaded,
        uploadsSkipped,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal sinkronisasi Google Drive.";
      writeSyncState({ lastError: msg });
      throw err;
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}

export interface RestoreResult {
  ok: boolean;
  restoredAt: string;
  dbRestored: boolean;
  dbSizeBytes: number;
  uploadsRestored: number;
}

/** Pulihkan database SQLite & file upload dari Google Drive ke lokal. */
export async function restoreFromGoogleDrive(): Promise<RestoreResult> {
  const folders = await ensureDriveFolders();
  const dbFiles = await listFilesInFolder(folders.databaseId);
  const remoteDb = dbFiles.find((f) => f.name === "sipresensi-dev.db");

  let dbRestored = false;
  let dbSizeBytes = 0;

  if (remoteDb) {
    const dbBuf = await downloadFileBuffer(remoteDb.id);
    const header = dbBuf.subarray(0, 15).toString("utf8");
    if (!header.startsWith("SQLite format 3")) {
      throw new Error("Berkas sipresensi-dev.db di Google Drive bukan database SQLite yang valid.");
    }

    const dbPath = resolveSqliteDbPath();
    const tmpRestore = `${dbPath}.restore-${Date.now()}`;
    await fs.promises.mkdir(path.dirname(dbPath), { recursive: true });
    await fs.promises.writeFile(tmpRestore, dbBuf);

    await prisma.$disconnect();
    try {
      await fs.promises.unlink(`${dbPath}-wal`).catch(() => {});
      await fs.promises.unlink(`${dbPath}-shm`).catch(() => {});
      await fs.promises.rename(tmpRestore, dbPath);
    } finally {
      await prisma.$connect();
      await ensureSqliteOptimized();
    }

    dbRestored = true;
    dbSizeBytes = dbBuf.length;
  }

  let uploadsRestored = 0;
  for (const folder of UPLOAD_FOLDERS) {
    const remoteFiles = await listFilesInFolder(folders.subFolders[folder]);
    const localDir = path.join(UPLOAD_ROOT, folder);
    await fs.promises.mkdir(localDir, { recursive: true });

    for (const rf of remoteFiles) {
      const target = path.join(localDir, path.basename(rf.name));
      if (fs.existsSync(target)) continue;
      const buf = await downloadFileBuffer(rf.id);
      await fs.promises.writeFile(target, buf);
      uploadsRestored++;
    }
  }

  const restoredAt = new Date().toISOString();
  writeSyncState({
    lastRestoreAt: restoredAt,
    lastError: null,
    rootFolderId: folders.rootId,
    rootFolderUrl: `https://drive.google.com/drive/folders/${folders.rootId}`,
  });

  return {
    ok: true,
    restoredAt,
    dbRestored,
    dbSizeBytes,
    uploadsRestored,
  };
}

/**
 * Jika berkas upload tidak ada di disk lokal, coba unduh dari Google Drive lalu simpan ke cache lokal.
 */
export async function fetchMissingUploadFromDrive(
  relativeKey: string
): Promise<Buffer | null> {
  if (!isGoogleDriveConfigured()) return null;
  const cleaned = relativeKey.replace(/\\/g, "/").replace(/^\/+/, "");
  const [folder, ...rest] = cleaned.split("/");
  if (!UPLOAD_FOLDERS.includes(folder as UploadFolder) || rest.length === 0) {
    return null;
  }
  const filename = rest.join("/");
  const targetPath = resolveUploadTargetPath(cleaned);
  if (!targetPath) return null;

  try {
    const folders = await ensureDriveFolders();
    const remoteFiles = await listFilesInFolder(
      folders.subFolders[folder as UploadFolder]
    );
    const match = remoteFiles.find((f) => f.name === filename);
    if (!match) return null;

    const buf = await downloadFileBuffer(match.id);
    await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.promises.writeFile(targetPath, buf);
    return buf;
  } catch {
    return null;
  }
}

/** Uji koneksi OAuth2 dan ambil informasi akun Google Drive + folder tujuan. */
export async function getDriveConnectionInfo() {
  const configured = isGoogleDriveConfigured();
  const cfg = getDriveConfig();
  const state = readSyncState();

  if (!configured) {
    return {
      configured: false,
      autoSync: cfg.autoSync,
      folderName: cfg.folderName,
      state,
      account: null,
      remoteBackups: [],
    };
  }

  const [aboutRes, folders] = await Promise.all([
    driveFetch(`${DRIVE_API}/about?fields=user(displayName,emailAddress),storageQuota`),
    ensureDriveFolders(),
  ]);

  if (!aboutRes.ok) {
    throw new Error(`Gagal mengakses Google Drive API: ${await aboutRes.text()}`);
  }

  const about = (await aboutRes.json()) as {
    user?: { displayName?: string; emailAddress?: string };
    storageQuota?: { usage?: string; limit?: string };
  };
  const remoteBackups = await listFilesInFolder(folders.databaseId);

  return {
    configured: true,
    autoSync: cfg.autoSync,
    folderName: cfg.folderName,
    rootFolderId: folders.rootId,
    rootFolderUrl: `https://drive.google.com/drive/folders/${folders.rootId}`,
    state,
    account: about.user ?? null,
    storageQuota: about.storageQuota ?? null,
    remoteBackups,
  };
}

/**
 * Jadwalkan sinkronisasi latar belakang (debounce 10 detik) jika GOOGLE_DRIVE_AUTO_SYNC=true.
 * Tidak pernah memblokir response API utama.
 */
export function scheduleDriveSync() {
  const cfg = getDriveConfig();
  if (!cfg.autoSync || !isGoogleDriveConfigured()) return;

  if (autoSyncTimer) {
    clearTimeout(autoSyncTimer);
  }
  autoSyncTimer = setTimeout(() => {
    autoSyncTimer = null;
    migrateAllToGoogleDrive().catch((err) => {
      console.error("Background Google Drive sync error:", err);
    });
  }, 10_000);
}
