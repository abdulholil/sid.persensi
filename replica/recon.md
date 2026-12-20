# Recon map: SIMASTEN PresensiKu + Vibrant Civic Sentinel (Web PWA & Admin Console)

Scope: Modul Presensi Pegawai & Pengamanan Sekolah/Unit Kerja Pemprov Banten — menggabungkan alur inti **PresensiKu SIMASTEN Provinsi Banten** (Presensi Harian Datang/Pulang, Presensi Apel, Selfie + Auto-Geotagging GPS Radius, Pengajuan Izin/Sakit/Cuti/Dinas Luar, PWA Installable) dengan struktur UI/UX & modul operasional dari referensi **PRD & Stitch (Vibrant Civic Sentinel)**.
For: Instansi Sekolah / Unit Kerja di Provinsi Banten (contoh kasus: SMKN 3 Tangerang / multi-unit kerja Pemprov Banten).
Date: 2026-12-15

## Sources

| # | source | URL / Path | notes |
| --- | --- | --- | --- |
| 1 | Portal Resmi SIMASTEN Pemprov Banten | https://simasten.bantenprov.go.id | Portal PWA resmi BKD Provinsi Banten; login NIP/ID, modul PresensiKu, Apel, Cuti, Dinas Luar |
| 2 | Dokumentasi & Panduan Publik SIMASTEN (BKD Banten) | https://bkd.bantenprov.go.id | Fitur auto-geotagging GPS, swafoto selfie, presensi harian & apel, instalasi PWA di Android/iOS |
| 3 | PRD Final Presensi Sekolah (User Upload) | `replica/screens/` & PRD v2.0 | Aturan shift 1/2/3 & reguler, kode status H/T/PC/I/S/A (+ C/DL), laporan tugas, PDF kop sekolah |
| 4 | Stitch Design Spec & 11 Reference Screens | `replica/screens/*.png` | Sistem desain *Vibrant Civic Sentinel*, layout mobile bottom-nav & admin sidebar |

## Core loop

Pegawai/petugas membuka PWA terpasang di HP → melihat kartu shift/jam kerja aktif dengan jam server WIB real-time → memverifikasi lokasi GPS dalam radius geofence instansi → mengambil swafoto (selfie) langsung dari kamera depan → mencatat kehadiran (Datang, Pulang, atau Apel), sementara pengelola unit kerja memantau kehadiran real-time, menyetujui izin/cuti/dinas luar, meninjau laporan tugas, dan mencetak rekap bulanan resmi berkop instansi ke PDF.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Login Pegawai & Pengelola | `/login` | Autentikasi NIP/ID & password, opsi ingat sesi | Input NIP/ID, input password + toggle lihat, tombol masuk, banner PWA install | default, error kredensial, loading, wajib ganti password |
| S02 | Ganti Password (Wajib / Mandiri) | `/profil/password` (atau redirect paksa setelah reset) | Mengganti password sementara atau mandiri (min 6 karakter) | Input password lama, baru, konfirmasi, validasi aturan | default, error password lama salah, mismatch, sukses |
| S03 | Beranda Presensi (Mobile PWA) | `/` (role pegawai/petugas) | Pusat absen datang, pulang, dan presensi apel dengan status real-time | Banner PWA install, header profil & status tugas, Shift Hero Card bergradien (Pagi/Siang/Malam/Reguler) + jam WIB live + status GPS, tombol CTA Absen Datang/Pulang/Apel, ringkasan statistik bulan berjalan (H/T/I-S-C-DL/PC), akses cepat, daftar laporan hari ini, bottom nav | dalam jendela absen, di luar jendela (terkunci), sudah absen datang, sudah selesai shift, sedang izin/cuti/DL, mobile 390px |
| S04 | Kamera Selfie & Verifikasi GPS | `/presensi/kamera?mode=datang\|pulang\|apel` | Pengambilan swafoto kamera depan & validasi jarak Haversine terhadap geofence | Viewport kamera 1:1 dengan panduan wajah + watermark jam WIB & pos/unit, kartu radar GPS (koordinat, akurasi, jarak ke titik pusat, badge VALID/DI LUAR RADIUS), pilihan kesiapan/catatan, tombol Kirim & Ulangi Foto | kamera aktif, izin kamera ditolak, GPS dalam radius, GPS di luar radius (tombol kirim terkunci), GPS tidak akurat/loading, sukses terkirim |
| S05 | Jadwal & Riwayat Kehadiran | `/jadwal` | Melihat kalender shift/hari kerja pribadi & riwayat log presensi lengkap | Filter chip (Semua, Shift 1/2/3/Reguler, Apel), ringkasan komposisi shift, strip kalender mingguan + kalender bulanan, kartu riwayat harian dengan detail selfie & GPS | filled, filter kosong, detail foto & koordinat terbuka |
| S06 | Laporan Tugas / Aktivitas Harian | `/laporan` | Mencatat laporan patroli/aktivitas harian dengan GPS & maks 3 foto (saat shift aktif) | Banner status shift aktif, pemilih tingkat kepentingan (Biasa/Penting), jenis tugas, lokasi pos/unit, uraian (0/300), upload/ambil maks 3 foto, badge GPS aktif, daftar riwayat laporan | shift aktif (form terbuka), di luar shift (form terkunci), upload maks 3 foto, daftar kosong/terisi |
| S07 | Pengajuan Izin, Sakit, Cuti & Dinas Luar | `/pengajuan` | Mengajukan ketidakhadiran/dinas luar sebelum shift berakhir & pantau status | Banner peringatan penguncian tombol absen, pemilih jenis (Sakit S, Izin I, Cuti C, Dinas Luar DL), pemilih tanggal/shift, alasan, upload bukti SKD/Surat Tugas, opsional rekan pengganti/tukar jaga, riwayat pengajuan | form default, terkirim (Menunggu), disetujui (I/S/C/DL), ditolak (A + catatan penolak) |
| S08 | Profil & Pengaturan Akun Mobile | `/profil` | Info NIP/ID, unit/pos penugasan, statistik disiplin pribadi, ganti password & logout | Kartu profil, info unit & radius, tautan Ganti Password, panduan Install PWA (Android/iOS), tombol Keluar | filled, modal panduan iOS |
| S09 | Dashboard Pengelola Instansi | `/admin` | Pusat pemantauan real-time kehadiran, kedisiplinan, pengajuan & laporan penting | Sidebar navigasi, topbar pencarian & jam WIB live, hero banner filter bulan, 6 KPI cards (Bertugas, Hadir Tepat, Terlambat, Menunggu Shift, Izin/Cuti/DL Antre, Laporan Penting), kartu distribusi personil/pos aktif, grafik batang bertumpuk per pegawai, grafik donat Indeks Kedisiplinan, grafik tren harian, daftar antrean persetujuan cepat, feed laporan terkini | filled, filter bulan berubah, empty (belum ada data bulan terpilih) |
| S10 | Manajemen Jadwal & Shift (Matriks) | `/admin/jadwal` | Mengatur jadwal shift bulanan seluruh personil (Shift 1/2/3/Reguler/Apel/Libur) | Legenda kode shift, kartu kesiapan 24 jam, tombol Auto-Rotasi & Simpan Jadwal, matriks tabel pegawai × tanggal 1–31 dengan klik sel ubah shift, ringkasan validasi & blok legalitas | filled, sel diedit (dirty state), tersimpan |
| S11 | Absensi Harian & Log Apel | `/admin/absensi` | Memantau detail absensi masuk, pulang, apel, foto selfie & titik GPS hari ini/tanggal terpilih | Filter tanggal, shift/jenis (Harian/Apel), status, tabel pegawai dengan thumbnail selfie, jarak GPS, jam masuk/pulang, status badge, modal detail foto & peta koordinat | filled, empty, modal detail foto |
| S12 | Persetujuan Izin, Sakit, Cuti & Dinas Luar | `/admin/pengajuan` | Meninjau bukti dokumen dan menyetujui/menolak permohonan pegawai | 4 kartu ringkas (Menunggu, Disetujui, Ditolak/Alpa, Penggantian), tab filter status, kartu permohonan mendesak dengan preview bukti & tombol Setujui / Tolak (+ catatan), tabel riwayat selesai | antrean menunggu, antrean kosong, modal preview dokumen |
| S13 | Tinjauan Laporan Tugas & Patroli | `/admin/laporan` | Meninjau semua laporan aktivitas/patroli dan memberi catatan tindak lanjut admin | Filter tanggal, pegawai, tingkat (Penting/Biasa), jenis; kartu laporan dengan galeri foto, koordinat GPS, input catatan admin & tombol Simpan | filled, filter kosong, catatan tersimpan |
| S14 | Rekapitulasi Bulanan & Export PDF Kop | `/admin/rekap` | Rekapitulasi total H/T/PC/I/S/C/DL/A + Apel + Laporan dan cetak PDF resmi berkop | Filter bulan, personil & pencarian, tabel rekap dengan baris total & expandable detail harian per pegawai, pratinjau dokumen formal berkop Provinsi Banten (logo, nama instansi, alamat, garis ganda, tabel rekap, legenda, blok ttd Pengelola & Kepala Sekolah/Instansi + QR hash), tombol Cetak/Download PDF & Export CSV | filled, detail harian terbuka, mode cetak PDF |
| S15 | Data Pegawai & Lokasi/Pos | `/admin/pegawai` | CRUD akun pegawai/satpam, assign role & pos/unit, reset password sementara | Tabel personil (NIP/ID, nama, jabatan/regu, pos, status aktif), modal Tambah/Ubah Pegawai, tombol Reset Password (set wajib ganti password), nonaktifkan akun | filled, tambah/edit modal, password reset tampil |
| S16 | Pengaturan Instansi & Geofence | `/admin/pengaturan` | Mengatur identitas kop surat, Kepala Instansi, titik koordinat pusat, radius GPS & aturan keamanan | Tab/bagian: (1) Identitas & Kop Instansi + Upload Logo, (2) Kepala Instansi & NIP, (3) Koordinat Geofence + tombol "Gunakan GPS Sekarang" + slider radius (meter) + sub-pos jaga, (4) Parameter Keamanan (Wajib Selfie, Toleransi Terlambat, Wajib GPS, Jam Kerja Reguler/Shift) | filled, ambil GPS browser, tersimpan |

## Flows

```
F01 Autentikasi & Wajib Ganti Password
    S01 (Login NIP/ID + Password) -> [jika wajib_ganti_password] S02 (Ganti Password) -> S03 (Pegawai) atau S09 (Pengelola)
    happy path clicks: 3 (isi ID, isi password, klik Masuk)
    edge: kredensial salah, akun nonaktif, password baru < 6 karakter atau sama dengan lama

F02 Presensi Datang / Pulang / Apel dengan Selfie & GPS (Core Loop)
    S03 (Beranda, klik Absen Datang/Pulang/Apel) -> S04 (Kamera Selfie & Verifikasi GPS) -> klik Kirim Presensi -> kembali ke S03 dengan status tercatat
    happy path clicks: 3 (klik Absen -> klik Ambil/Kirim Foto -> konfirmasi)
    edge: di luar jendela waktu (terkunci), di luar radius geofence (ditolak + tampil jarak meter), izin kamera/GPS ditolak browser, sudah absen sebelumnya (idempoten/cegah ganda), absen pulang terlalu awal (PC), terlambat (T)

F03 Pengajuan Izin / Sakit / Cuti / Dinas Luar & Persetujuan Pengelola
    Pegawai: S03 -> S07 (pilih jenis S/I/C/DL, tanggal/shift, alasan, upload bukti) -> Kirim (status Menunggu, tombol absen shift tsb terkunci)
    Pengelola: S09 / S12 -> tinjau bukti -> klik Setujui (status I/S/C/DL) atau Tolak (status A + catatan)
    happy path clicks: 5 (pegawai) + 2 (pengelola)
    edge: shift sudah diabsen atau sudah berakhir (ditolak), file bukti terlalu besar/format salah

F04 Laporan Tugas / Patroli Harian
    S03 -> S06 (pilih tingkat Biasa/Penting, jenis, lokasi, uraian, ambil/upload maks 3 foto + GPS) -> Kirim -> S13 (Pengelola meninjau & memberi catatan)
    happy path clicks: 5
    edge: membuat laporan di luar shift berjalan (ditolak), lebih dari 3 foto

F05 Pengelolaan Jadwal Shift Bulanan
    S09 -> S10 (pilih bulan, klik sel jadwal atau Auto-Rotasi 3 Shift, klik Simpan Jadwal) -> S05 (pegawai melihat jadwal terbaru)
    happy path clicks: 3

F06 Rekapitulasi Bulanan & Cetak PDF Resmi Berkop
    S09 -> S14 (pilih bulan, periksa tabel & detail harian, klik Cetak / Unduh PDF Resmi)
    happy path clicks: 3
    edge: bulan tanpa data presensi, logo/kepala instansi belum diisi (pakai fallback yang jelas)

F07 Pengaturan Geofence & Data Pegawai
    S09 -> S16 (klik Gunakan GPS Sekarang, atur radius meter, isi kop & Kepala Instansi, Simpan) & S15 (tambah/edit pegawai, reset password)
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| AppShellMobile | bottom-nav 5 tab + topbar + install banner | default, pwa-installed, offline | S03, S04, S05, S06, S07, S08 |
| AppShellAdmin | fixed 260px sidebar + topbar search & WIB clock | default, mobile-drawer, active-route | S09, S10, S11, S12, S13, S14, S15, S16 |
| ShiftHeroCard | Shift 1 Pagi (sky-gold), Shift 2 Sore (amber-coral), Shift 3 Malam (slate-indigo), Reguler/Apel (royal-blue) | active-window, locked-window, checked-in, completed, on-leave | S03 |
| Button | primary, emerald-confirm, secondary, ghost, danger | default, hover, active, focus-visible, disabled, loading | all |
| StatusBadge | H, T, PC, T+PC, I, S, C, DL, A, Menunggu, Disetujui, Ditolak, Penting, Biasa | default | S03, S05, S07, S09, S11, S12, S13, S14 |
| CameraSelfieHUD | 1:1 square viewport, face-guide overlay, watermark WIB | streaming, captured, permission-denied, error | S04 |
| GeofenceRadarCard | valid-in-radius, out-of-radius, acquiring-gps | loading, valid, invalid, error | S03, S04, S16 |
| StatCard | compact-mobile (4-grid), admin-kpi (6-grid) | default, alert-highlight | S03, S09, S12 |
| Charts (SVG) | stacked-bar, donut-discipline, line-trend, horizontal-bar | filled, empty | S09 |
| DataTable | sticky-header, expandable-row, matrix-grid | filled, empty, loading | S10, S11, S12, S14, S15 |
| OfficialKopPDF | print-ready A4 container + Kop Pemprov Banten + dual signature | preview, print | S14, S16 |
| Input / Select / Textarea | standard, search, password-toggle | default, focus, error, disabled | all |

## Inferred data model

```
InstitutionSettings  id, name, npsn_or_code, address, phone, email, logo_url,
                     head_name, head_nip, manager_name, signature_city,
                     center_lat, center_lng, radius_meters, late_tolerance_minutes,
                     require_selfie, require_gps, block_mock_gps, work_mode ('shift_3' | 'regular_asn')
                     evidence: S14 kop surat, S16 pengaturan sekolah & geofence
                     confidence: high

LocationPost  id, name, description, lat, lng, radius_meters, is_active
              evidence: PRD Lingkup/Lingkungan, S16 Sub-Pos Jaga
              confidence: high

User  id, employee_id (NIP/NIK/ID), name, password_hash, role ('pegawai' | 'pengelola'),
      unit_or_regu, post_id, phone, avatar_url, is_active, must_change_password
      evidence: PRD Satpam, S01 login, S15 data personil
      confidence: high

Schedule  id, date (YYYY-MM-DD), user_id, shift_code ('1' | '2' | '3' | 'R' | 'L'), post_id
          evidence: PRD Jadwal, S05 jadwal pribadi, S10 matriks roster
          confidence: high

Attendance  id, date (YYYY-MM-DD), user_id, shift_code, attendance_type ('harian' | 'apel'),
            check_in_at, check_out_at, status ('H' | 'T' | 'PC' | 'T+PC' | 'I' | 'S' | 'C' | 'DL' | 'A'),
            check_in_photo, check_out_photo, check_in_lat, check_in_lng, check_in_distance_m,
            check_out_lat, check_out_lng, check_out_distance_m, late_minutes, readiness_note, note
            evidence: PRD Absensi, S04 kamera & GPS, SIMASTEN PresensiKu (harian + apel)
            confidence: high

LeaveRequest  id, date (YYYY-MM-DD), end_date, user_id, shift_code,
              type ('I' | 'S' | 'C' | 'DL'), reason, attachment_url,
              replacement_user_id, status ('pending' | 'approved' | 'rejected'),
              reviewed_by, admin_note, created_at, reviewed_at
              evidence: PRD Pengajuan, S07 & S12, SIMASTEN Cuti & Dinas Luar
              confidence: high

TaskReport  id, date (YYYY-MM-DD), user_id, shift_code, level ('biasa' | 'penting'),
            category, location_name, description, photos_json (max 3),
            lat, lng, admin_note, reviewed_by, created_at
            evidence: PRD Laporan, S06 & S13
            confidence: high
```

Relationships: `LocationPost 1-n User`, `User 1-n Schedule`, `User 1-n Attendance`, `User 1-n LeaveRequest`, `User 1-n TaskReport`.

## Feature matrix

See `replica/features.csv`. Must: 22, should: 8, could: 4, skip: 2.

## Out of scope (cannot or should not be cloned)

- **Data kepegawaian resmi BKD / E-Kinerja / Kenaikan Pangkat / Pensiun / KGB SIMASTEN** (`skip`): modul HR terpusat milik pemerintah provinsi yang terhubung ke BKN/SIASN.
- **Database Google Sheets / Google Apps Script & Google Drive milik SMKN 3 Tangerang** (`skip`): diganti oleh database relasional lokal (SQLite + Prisma) & penyimpanan lokal aman agar aplikasi mandiri, cepat, dan siap dikembangkan.
- **Logo resmi Pemprov Banten / SMKN 3 Tangerang berhak cipta & aset foto pihak ketiga** (`skip` saat build): diganti SVG logo geometris bersih & avatar inisial/ilustrasi orisinal (aturan clean-room `replica-design`).

## Size

Screens: 16 (`S01`–`S16`), flows: 7 (`F01`–`F07`), entities: 7. Hard parts:
1. Validasi waktu server WIB lintas tengah malam (Shift 3 mulai 00:00 dengan tombol buka 22:00 malam sebelumnya, dan Shift 2 pulang 00:00 hari berikutnya).
2. Integrasi kamera depan (`getUserMedia`) + Geolocation API + perhitungan jarak Haversine & pencegahan absen ganda.
3. Generator Rekap Bulanan & Cetak PDF resmi berkop instansi yang presisi di browser.

Size: M (dibangun bertahap: shell → vertical slice presensi → seluruh layar pegawai & pengelola).
