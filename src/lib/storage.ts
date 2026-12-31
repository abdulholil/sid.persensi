import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const UPLOAD_ROOT = path.resolve(process.cwd(), "storage", "uploads");

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export type UploadFolder = "selfies" | "leaves" | "reports" | "logos";

/** Simpan file base64 data URI ke storage lokal privat, kembalikan relative key. */
export function saveBase64Upload(
  dataUri: string,
  folder: UploadFolder
): string {
  const match = /^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/.exec(dataUri.trim());
  if (!match) {
    throw new Error("Format berkas tidak valid (harus base64 data URI).");
  }
  const mime = match[1].toLowerCase();
  const ext = ALLOWED_MIME[mime];
  if (!ext) {
    throw new Error("Tipe berkas tidak didukung. Gunakan JPG, PNG, WebP, atau PDF.");
  }

  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 5 * 1024 * 1024) {
    throw new Error("Ukuran berkas maksimal 5 MB.");
  }

  const targetDir = path.join(UPLOAD_ROOT, folder);
  fs.mkdirSync(targetDir, { recursive: true });
  const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  fs.writeFileSync(path.join(targetDir, filename), buffer);

  return `${folder}/${filename}`;
}

/** Validasi dan ubah relative key menjadi path absolut aman di dalam UPLOAD_ROOT. */
export function resolveUploadTargetPath(relativeKey: string): string | null {
  const cleaned = relativeKey.replace(/\\/g, "/").replace(/^\/+/, "");
  const full = path.resolve(UPLOAD_ROOT, cleaned);
  if (full !== UPLOAD_ROOT && !full.startsWith(UPLOAD_ROOT + path.sep)) {
    return null;
  }
  return full;
}

export function resolveUploadPath(relativeKey: string): string | null {
  const full = resolveUploadTargetPath(relativeKey);
  if (!full || !fs.existsSync(full)) return null;
  return full;
}

export function getMimeFromFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".pdf") return "application/pdf";
  return "image/jpeg";
}

/** Daftar seluruh relative key file lokal di dalam storage/uploads. */
export async function listLocalUploadKeys(): Promise<string[]> {
  const keys: string[] = [];
  if (!fs.existsSync(UPLOAD_ROOT)) return keys;

  const folders = await fs.promises.readdir(UPLOAD_ROOT, { withFileTypes: true });
  for (const dir of folders) {
    if (!dir.isDirectory()) continue;
    const dirPath = path.join(UPLOAD_ROOT, dir.name);
    const files = await fs.promises.readdir(dirPath, { withFileTypes: true });
    for (const file of files) {
      if (file.isFile()) {
        keys.push(`${dir.name}/${file.name}`);
      }
    }
  }
  return keys;
}
