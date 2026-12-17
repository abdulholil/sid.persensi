# Test Plan: SiPresensi Banten

Generated from `replica/recon.md` flows (`F01`–`F07`).

## F01 Autentikasi & Wajib Ganti Password
- **F01-H1**: Login dengan NIP/ID valid (`STP-01` / `123456` atau pengelola `198204122008011015` / `admin123`) → cookie sesi tersimpan, diarahkan ke `/` atau `/admin`.
- **F01-N1**: Login dengan password salah → status `401` dan pesan kesalahan jelas.
- **F01-N2**: Pegawai mengakses `/api/admin/dashboard` → ditolak `403`.
- **F01-E1**: Ganti password kurang dari 6 karakter atau sama dengan lama → ditolak `400`.
- **F01-H2**: Reset password oleh pengelola menandai `mustChangePassword = true`.

## F02 Presensi Datang, Pulang & Apel (Selfie + GPS)
- **F02-H1**: Presensi Apel dalam radius geofence (`<= 80m`) dengan foto base64 → tercatat status `H`, `distanceMeters` tersimpan.
- **F02-N1**: Presensi di luar radius geofence (`> 80m`) → ditolak `400` dengan informasi jarak aktual (meter).
- **F02-E1**: Double-submit presensi untuk sesi yang sama → ditolak `409` (idempoten).
- **F02-E2**: Presensi di luar jendela waktu shift → ditolak server.

## F03 Pengajuan Izin, Sakit, Cuti & Dinas Luar
- **F03-H1**: Pegawai mengirim pengajuan untuk shift terjadwal yang akan datang → tersimpan `pending`.
- **F03-E1**: Pengajuan ganda pada tanggal & shift yang sama → ditolak `409`.
- **F03-H2**: Pengelola menyetujui atau menolak pengajuan → status `Attendance` otomatis menjadi `I`/`S`/`C`/`DL` atau `A`.

## F04 Laporan Tugas Harian
- **F04-H1**: Pegawai mengirim laporan saat shift berjalan (atau peninjauan admin) → tercatat dan pengelola dapat menyimpan `adminNote`.
- **F04-N1**: Uraian laporan < 10 karakter → ditolak `400`.

## F05 Manajemen Jadwal Shift
- **F05-H1**: Pengelola membaca matriks bulanan dan memperbarui sel jadwal (`PUT /api/admin/schedules`) → tersimpan dan terbaca di jadwal pegawai.

## F06 Dashboard & Rekapitulasi PDF
- **F06-H1**: Pengelola memuat `GET /api/admin/dashboard` dan `GET /api/admin/recap` → KPI, grafik, dan tabel rekap lengkap dengan `documentNumber` dan data kop instansi muncul.

## F07 Data Pegawai & Pengaturan Geofence
- **F07-H1**: Pengelola menambah pegawai baru, mereset sandi, dan memperbarui pengaturan instansi/geofence.
