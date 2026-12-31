import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const REDIRECT_URI = "http://localhost:3456/callback";
const SCOPE = "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.metadata.readonly";

function loadEnvLocal() {
  for (const filename of [".env.local", ".env"]) {
    const p = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(p)) continue;
    const lines = fs.readFileSync(p, "utf8").split(/\r?\n/);
    for (const line of lines) {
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

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (ans) => {
      rl.close();
      resolve(ans.trim());
    });
  });
}

async function main() {
  loadEnvLocal();
  const clientId =
    process.env.GOOGLE_DRIVE_CLIENT_ID ||
    (await ask("Masukkan GOOGLE_DRIVE_CLIENT_ID: "));
  const clientSecret =
    process.env.GOOGLE_DRIVE_CLIENT_SECRET ||
    (await ask("Masukkan GOOGLE_DRIVE_CLIENT_SECRET: "));

  if (!clientId || !clientSecret) {
    console.error("Client ID dan Client Secret wajib diisi.");
    process.exit(1);
  }

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", SCOPE);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");

  console.log("\n1. Pastikan di Google Cloud Console > OAuth Client ID,");
  console.log(`   Authorized redirect URI berisi: ${REDIRECT_URI}`);
  console.log("\n2. Buka URL berikut di browser dan setujui akses Google Drive:\n");
  console.log(authUrl.toString());
  console.log("\nMenunggu callback di http://localhost:3456/callback ...\n");

  const code = await new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || "/", REDIRECT_URI);
      if (reqUrl.pathname !== "/callback") {
        res.writeHead(404);
        res.end("Not Found");
        return;
      }
      const err = reqUrl.searchParams.get("error");
      const authCode = reqUrl.searchParams.get("code");
      if (err) {
        res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
        res.end(`<h3>Otorisasi gagal: ${err}</h3>`);
        server.close();
        reject(new Error(err));
        return;
      }
      if (!authCode) {
        res.writeHead(400);
        res.end("Missing code");
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        "<h2>Berhasil!</h2><p>Refresh token sedang diproses di terminal. Tab ini boleh ditutup.</p>"
      );
      server.close();
      resolve(authCode);
    });
    server.listen(3456, "127.0.0.1");
  });

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code",
    }).toString(),
  });

  const tokenJson = await tokenRes.json();
  if (!tokenRes.ok || !tokenJson.refresh_token) {
    console.error("Gagal menukar kode menjadi refresh_token:", tokenJson);
    process.exit(1);
  }

  console.log("\n=== BERHASIL MENDAPATKAN REFRESH TOKEN ===");
  console.log("Tambahkan baris berikut ke file .env.local Anda:\n");
  console.log(`GOOGLE_DRIVE_CLIENT_ID="${clientId}"`);
  console.log(`GOOGLE_DRIVE_CLIENT_SECRET="${clientSecret}"`);
  console.log(`GOOGLE_DRIVE_REFRESH_TOKEN="${tokenJson.refresh_token}"`);
  console.log(`GOOGLE_DRIVE_FOLDER_NAME="SiPresensi-Banten-DB"`);
  console.log(`GOOGLE_DRIVE_AUTO_SYNC="true"\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
