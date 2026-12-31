import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

function loadEnv() {
  for (const filename of [".env.local", ".env"]) {
    const p = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

loadEnv();

const CLIENT_ID = (process.env.GOOGLE_DRIVE_CLIENT_ID || "").trim();
const CLIENT_SECRET = (process.env.GOOGLE_DRIVE_CLIENT_SECRET || "").trim();
const REFRESH_TOKEN = (process.env.GOOGLE_DRIVE_REFRESH_TOKEN || "").trim();
const FOLDER_ID = (process.env.GOOGLE_DRIVE_FOLDER_ID || "").trim() || null;
const FOLDER_NAME = (process.env.GOOGLE_DRIVE_FOLDER_NAME || "SiPresensi-Banten-DB").trim();

const DRIVE_API = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";
const UPLOAD_ROOT = path.resolve(process.cwd(), "storage", "uploads");
const FOLDERS = ["selfies", "leaves", "reports", "logos"];

if (!CLIENT_ID || !CLIENT_SECRET || !REFRESH_TOKEN) {
  console.error(
    "Error: GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET, dan GOOGLE_DRIVE_REFRESH_TOKEN harus diisi di .env.local.\n" +
      "Jalankan `npm run db:gdrive-auth` untuk mendapatkan refresh token."
  );
  process.exit(1);
}

const prisma = new PrismaClient();

async function getAccessToken() {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      refresh_token: REFRESH_TOKEN,
      grant_type: "refresh_token",
    }).toString(),
  });
  const json = await res.json();
  if (!res.ok || !json.access_token) {
    throw new Error(`OAuth2 gagal: ${json.error_description || json.error}`);
  }
  return json.access_token;
}

function escapeQ(s) {
  return s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

async function driveJson(token, url, init = {}) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) throw new Error(`Drive API (${res.status}): ${await res.text()}`);
  return res.json();
}

async function findOrCreateFolder(token, name, parentId) {
  const p = parentId ? `'${escapeQ(parentId)}' in parents and ` : `'root' in parents and `;
  const q = `${p}name = '${escapeQ(name)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const data = await driveJson(
    token,
    `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=1`
  );
  if (data.files?.[0]?.id) return data.files[0].id;

  const created = await driveJson(token, `${DRIVE_API}/files?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      mimeType: "application/vnd.google-apps.folder",
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  return created.id;
}

async function listFiles(token, folderId) {
  const q = `'${escapeQ(folderId)}' in parents and trashed = false`;
  const data = await driveJson(
    token,
    `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,size)&pageSize=500`
  );
  return data.files || [];
}

async function upsertFile(token, name, folderId, buf, mimeType, existingId) {
  if (existingId) {
    return driveJson(
      token,
      `${DRIVE_UPLOAD_API}/files/${existingId}?uploadType=media&fields=id,name`,
      {
        method: "PATCH",
        headers: { "Content-Type": mimeType },
        body: new Uint8Array(buf),
      }
    );
  }
  const boundary = `b_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const meta = JSON.stringify({ name, parents: [folderId] });
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`
    ),
    buf,
    Buffer.from(`\r\n--${boundary}--`),
  ]);
  return driveJson(
    token,
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name`,
    {
      method: "POST",
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body: new Uint8Array(body),
    }
  );
}

function getMime(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".pdf") return "application/pdf";
  return "image/jpeg";
}

function resolveDbPath() {
  const url = process.env.DATABASE_URL || "file:./dev.db";
  const filePath = url.replace(/^file:/, "");
  if (!path.isAbsolute(filePath)) {
    const inPrisma = path.resolve(process.cwd(), "prisma", filePath);
    if (fs.existsSync(inPrisma) || filePath.startsWith("./")) return inPrisma;
    return path.resolve(process.cwd(), filePath);
  }
  return filePath;
}

async function migrateUp() {
  const token = await getAccessToken();
  const rootId = FOLDER_ID || (await findOrCreateFolder(token, FOLDER_NAME));
  const databaseId = await findOrCreateFolder(token, "database", rootId);
  const uploadsId = await findOrCreateFolder(token, "uploads", rootId);

  const tmpSnap = path.join(os.tmpdir(), `sipresensi-snap-${Date.now()}.db`);
  await prisma.$executeRawUnsafe(`VACUUM INTO '${tmpSnap.replace(/\\/g, "/").replace(/'/g, "''")}';`);
  const dbBuf = await fs.promises.readFile(tmpSnap);
  await fs.promises.unlink(tmpSnap).catch(() => {});

  const [institutionSettings, locationPosts, users, schedules, attendances, leaveRequests, taskReports] =
    await Promise.all([
      prisma.institutionSettings.findMany(),
      prisma.locationPost.findMany(),
      prisma.user.findMany(),
      prisma.schedule.findMany(),
      prisma.attendance.findMany(),
      prisma.leaveRequest.findMany(),
      prisma.taskReport.findMany(),
    ]);

  const jsonBuf = Buffer.from(
    JSON.stringify(
      {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        data: {
          institutionSettings,
          locationPosts,
          users,
          schedules,
          attendances,
          leaveRequests,
          taskReports,
        },
      },
      null,
      2
    )
  );

  const dbFiles = await listFiles(token, databaseId);
  const byName = new Map(dbFiles.map((f) => [f.name, f]));

  await upsertFile(
    token,
    "sipresensi-dev.db",
    databaseId,
    dbBuf,
    "application/x-sqlite3",
    byName.get("sipresensi-dev.db")?.id
  );
  await upsertFile(
    token,
    "sipresensi-backup.json",
    databaseId,
    jsonBuf,
    "application/json",
    byName.get("sipresensi-backup.json")?.id
  );

  let uploaded = 0;
  let skipped = 0;
  for (const folder of FOLDERS) {
    const dir = path.join(UPLOAD_ROOT, folder);
    if (!fs.existsSync(dir)) continue;
    const subId = await findOrCreateFolder(token, folder, uploadsId);
    const remote = await listFiles(token, subId);
    const remoteMap = new Map(remote.map((f) => [f.name, f]));

    for (const file of await fs.promises.readdir(dir)) {
      const full = path.join(dir, file);
      const stat = await fs.promises.stat(full);
      if (!stat.isFile()) continue;
      const ex = remoteMap.get(file);
      if (ex && Number(ex.size) === stat.size) {
        skipped++;
        continue;
      }
      const buf = await fs.promises.readFile(full);
      await upsertFile(token, file, subId, buf, getMime(file), ex?.id);
      uploaded++;
    }
  }

  console.log("Migrasi ke Google Drive selesai!");
  console.log(`Folder: https://drive.google.com/drive/folders/${rootId}`);
  console.log(`Database SQLite: ${(dbBuf.length / 1024).toFixed(1)} KB`);
  console.log(`Uploads: ${uploaded} diunggah, ${skipped} dilewati (sudah sinkron)`);
}

async function restoreDown() {
  const token = await getAccessToken();
  const rootId = FOLDER_ID || (await findOrCreateFolder(token, FOLDER_NAME));
  const databaseId = await findOrCreateFolder(token, "database", rootId);
  const uploadsId = await findOrCreateFolder(token, "uploads", rootId);

  const dbFiles = await listFiles(token, databaseId);
  const remoteDb = dbFiles.find((f) => f.name === "sipresensi-dev.db");
  if (!remoteDb) {
    throw new Error("Berkas sipresensi-dev.db tidak ditemukan di Google Drive.");
  }

  const res = await fetch(`${DRIVE_API}/files/${remoteDb.id}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const dbBuf = Buffer.from(await res.arrayBuffer());
  if (!dbBuf.subarray(0, 15).toString("utf8").startsWith("SQLite format 3")) {
    throw new Error("Berkas di Google Drive bukan file SQLite valid.");
  }

  const dbPath = resolveDbPath();
  await prisma.$disconnect();
  await fs.promises.mkdir(path.dirname(dbPath), { recursive: true });
  await fs.promises.unlink(`${dbPath}-wal`).catch(() => {});
  await fs.promises.unlink(`${dbPath}-shm`).catch(() => {});
  await fs.promises.writeFile(dbPath, dbBuf);

  let restoredFiles = 0;
  for (const folder of FOLDERS) {
    const subId = await findOrCreateFolder(token, folder, uploadsId);
    const remote = await listFiles(token, subId);
    const dir = path.join(UPLOAD_ROOT, folder);
    await fs.promises.mkdir(dir, { recursive: true });
    for (const rf of remote) {
      const target = path.join(dir, path.basename(rf.name));
      if (fs.existsSync(target)) continue;
      const fRes = await fetch(`${DRIVE_API}/files/${rf.id}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      await fs.promises.writeFile(target, Buffer.from(await fRes.arrayBuffer()));
      restoredFiles++;
    }
  }

  console.log("Restore dari Google Drive selesai!");
  console.log(`Database dipulihkan ke ${dbPath} (${(dbBuf.length / 1024).toFixed(1)} KB)`);
  console.log(`Uploads dipulihkan: ${restoredFiles} file`);
}

const isRestore = process.argv.includes("--restore");
(isRestore ? restoreDown() : migrateUp())
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
