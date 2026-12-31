# Panduan Push ke GitHub & Setup Database Google Drive (SiPresensi Banten)

Dokumen ini berisi panduan lengkap untuk:
1. Menyiapkan kredensial **Google Drive OAuth2** untuk migrasi database & file upload.
2. Melakukan **commit & push ke GitHub** (`https://github.com/abdulholil/sid.persensi.git`, branch `main`) dengan aman tanpa membocorkan data rahasia atau database lokal.

---

## Bagian 1: Setup OAuth2 Google Drive (Opsional Sebelum / Sesudah Push)

> **Penting:** File kredensial `.env.local`, database lokal `prisma/dev.db`, dan folder `storage/` sudah otomatis diabaikan oleh `.gitignore` agar **tidak ikut ter-push ke GitHub**.

1. Buka [Google Cloud Console](https://console.cloud.google.com/) dan buat/pilih project.
2. Aktifkan **Google Drive API** di menu **APIs & Services → Library**.
3. Konfigurasikan **OAuth consent screen**:
   - Pilih **External** (untuk akun `@gmail.com` pribadi) atau **Internal** (Google Workspace).
   - Tambahkan akun Gmail Anda ke **Test users** jika status aplikasi masih *Testing*.
   - Tambahkan scope `https://www.googleapis.com/auth/drive.file` dan `https://www.googleapis.com/auth/drive.metadata.readonly`.
4. Buka **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**
   - Authorized redirect URIs: `http://localhost:3456/callback`
   - Salin **Client ID** dan **Client Secret**.
5. Salin `.env.example` menjadi `.env.local`, isi `GOOGLE_DRIVE_CLIENT_ID` dan `GOOGLE_DRIVE_CLIENT_SECRET`, lalu jalankan helper untuk mendapatkan Refresh Token:
   ```powershell
   node scripts/gdrive-oauth-helper.mjs
   ```
   Buka URL yang muncul di browser, setujui akses, lalu salin `GOOGLE_DRIVE_REFRESH_TOKEN` ke `.env.local`.
6. Jalankan migrasi awal database & file upload ke Google Drive:
   ```powershell
   node scripts/migrate-gdrive.mjs
   ```
   *(Atau buka menu **Pengaturan Instansi → Bagian 3 (Migrasi & Sinkronisasi Database Google Drive)** di dashboard Admin).*
7. Untuk memulihkan database dari Google Drive di perangkat/server baru:
   ```powershell
   node scripts/migrate-gdrive.mjs --restore
   ```

---

## Bagian 2: Persiapan & Cek Keamanan Sebelum Push ke GitHub

Di Windows, jika perintah `git` belum dikenali di terminal PowerShell, gunakan path lengkap Git:
`"C:\Program Files\Git\cmd\git.exe"` (atau tambahkan `C:\Program Files\Git\cmd` ke Environment Variable `PATH`).

### Langkah 1 — Pastikan file sensitif & cache tidak ikut ter-commit
Jalankan di root proyek (`d:\gravity\sid.presensi`):

```powershell
# Jika PowerShell belum mengenali 'git', buat alias sementara untuk sesi ini:
Set-Alias git "C:\Program Files\Git\cmd\git.exe"

# Hapus pelacakan cache TypeScript jika sebelumnya sempat ter-track
git rm --cached tsconfig.tsbuildinfo 2>$null

# Cek daftar file yang akan masuk commit
git status
```

Pastikan file berikut **TIDAK** muncul di `git status` sebagai file yang akan di-commit:
- `.env` atau `.env.local`
- `prisma/dev.db`, `prisma/dev.db-wal`, `prisma/dev.db-shm`
- `storage/` (berisi foto selfie, surat izin, laporan)
- `node_modules/` atau `.next/`

Pastikan file `.env.example` **ikut** di-commit sebagai templat untuk developer/server lain.

---

## Bagian 3: Commit & Push ke GitHub

### Langkah 2 — Stage semua perubahan
```powershell
git add .
git status
```
Periksa kembali output `git status` agar hanya source code, konfigurasi aman, dan panduan yang masuk staging.

### Langkah 3 — Buat Commit
```powershell
git commit -m "fix: perbaiki bugs, optimasi loading, dan tambah migrasi database Google Drive OAuth2"
```

### Langkah 4 — Sinkronkan dengan Remote & Push ke Branch `main`
Remote `origin` pada repo ini sudah terhubung ke `https://github.com/abdulholil/sid.persensi.git`.

```powershell
# Pastikan remote origin benar
git remote -v

# Tarik pembaruan terbaru dari GitHub (jika ada commit di remote)
git pull --rebase origin main

# Push ke GitHub
git push -u origin main
```

---

## Bagian 4: Autentikasi Jika Diminta Login saat `git push`

Jika saat `git push` muncul prompt login atau error `Authentication failed`:
1. **Opsi 1 — GitHub CLI (`gh`)** *(direkomendasikan)*:
   ```powershell
   gh auth login
   ```
   Pilih **GitHub.com → HTTPS → Login with a web browser**, lalu ikuti kode otorisasi di browser. Setelah selesai, jalankan ulang `git push -u origin main`.
2. **Opsi 2 — Git Credential Manager / Personal Access Token (PAT)**:
   - Buka **GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)**.
   - Buat token dengan centang scope **`repo`**.
   - Saat Git meminta password di terminal/popup, masukkan **PAT** tersebut (bukan password akun GitHub).

---

## Bagian 5: Catatan Untuk PowerShell Windows

Jika menemui error `running scripts is disabled on this system` saat menjalankan `npm` atau `npx` di PowerShell, gunakan salah satu cara berikut:
- Jalankan lewat CMD wrapper:
  ```powershell
  cmd /c npm run build
  ```
- Atau panggil langsung dengan `node`:
  ```powershell
  node scripts/migrate-gdrive.mjs
  ```
