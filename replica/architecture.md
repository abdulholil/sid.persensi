# Architecture: SiPresensi Banten (a rebuild of SIMASTEN PresensiKu + Vibrant Civic Sentinel)

## Stack

| layer | choice | why |
| --- | --- | --- |
| web & PWA | Next.js (App Router) + TypeScript | SSR/CSR hybrid, API route handlers dalam satu repo, dukungan PWA manifest & service worker |
| styling | Tailwind CSS + CSS custom properties | Token dari `replica/design/tokens.json`, konsisten mobile PWA & desktop console |
| database | SQLite | Nol konfigurasi eksternal, cepat, transaksional untuk skala instansi/sekolah, mudah migrasi ke Postgres |
| ORM | Prisma | Skema tipe aman, migrasi deterministik, query terindeks |
| auth | Signed HTTP-only Cookie (HMAC-SHA256) + `crypto.scrypt` | Tanpa dependensi eksternal, sesi bertahan 14 hari di HP, verifikasi role & `mustChangePassword` di server |
| files | Lokal terproteksi (`storage/uploads/`) via `/api/files/[...path]` | Foto selfie & bukti surat tidak terbuka publik; hanya pemilik atau pengelola terautentikasi |
| PDF & CSV | Print-ready A4 Official Kop CSS (`window.print()`) + CSV generator | Kop surat instansi Provinsi Banten & blok tanda tangan vektor tajam tanpa dependensi headless Chrome |
| jobs / rules | Lazy server evaluator + `POST /api/system/finalize-shifts` | Evaluasi status otomatis `PC` (lupa pulang) dan `A` (alpa) saat membaca dashboard/rekap atau dipicu manual |

## Schema

Tables: 7 (`InstitutionSettings`, `LocationPost`, `User`, `Schedule`, `Attendance`, `LeaveRequest`, `TaskReport`).
Access rules: Semua route `/api/*` (kecuali `/api/auth/login` dan `/api/health`) memverifikasi cookie sesi di server. Data pegawai disaring oleh `session.userId`; rute `/api/admin/*` wajib `session.role === 'pengelola'`. Foto di `/api/files/*` mengecek kepemilikan atau role pengelola.

Lihat SQL lengkap di [`replica/schema.sql`](file:///d:/gravity/sid.presensi/replica/schema.sql).

## API

### Autentikasi & Profil (F01)
| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| `POST /api/auth/login` | Verifikasi NIP/ID + password, set cookie 14 hari | publik | `{ employeeId, password }` | `{ user, mustChangePassword }` | F01 |
| `POST /api/auth/logout` | Hapus cookie sesi | terautentikasi | — | `{ ok: true }` | F01 |
| `GET /api/auth/me` | Ambil profil user aktif & pengaturan instansi | terautentikasi | — | `{ user, institution }` | F01 |
| `POST /api/auth/change-password` | Ganti password (min 6 char, cek lama) | terautentikasi | `{ oldPassword, newPassword }` | `{ ok: true }` | F01 |

### Presensi, Jadwal, Pengajuan & Laporan Pegawai (F02, F03, F04)
| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| `GET /api/clock` | Sinkronisasi jam server WIB (UTC+7) | terautentikasi | — | `{ serverTimeIso, wibFormatted, dateWib }` | F02 |
| `GET /api/employee/home` | Status shift aktif, jendela absen, geofence, ringkasan bulan & laporan hari ini | pegawai / pengelola | — | `{ activeShift, attendance, apel, stats, recentReports, institution, posts }` | F02 |
| `POST /api/attendance/check-in` | Catat absen datang / apel (validasi jendela WIB, radius Haversine, selfie, cegah ganda) | terautentikasi | `{ mode: 'harian'\|'apel', shiftCode, lat, lng, accuracy, photoBase64, readiness, note }` | `{ attendance, distanceMeters, status }` | F02 |
| `POST /api/attendance/check-out` | Catat absen pulang (validasi sudah datang, hitung PC bila sebelum jendela, selfie, GPS) | terautentikasi | `{ attendanceId, lat, lng, accuracy, photoBase64, note }` | `{ attendance, distanceMeters, status }` | F02 |
| `GET /api/employee/schedule` | Jadwal & riwayat presensi bulan terpilih milik sendiri | terautentikasi | `?month=YYYY-MM` | `{ schedules, attendances, summary }` | F02 |
| `GET /api/employee/leave` | Daftar pengajuan Izin/Sakit/Cuti/DL pribadi & daftar rekan pengganti | terautentikasi | — | `{ requests, eligibleShifts, colleagues }` | F03 |
| `POST /api/employee/leave` | Kirim pengajuan I/S/C/DL (+ bukti opsional) & kunci shift | terautentikasi | `{ date, endDate, shiftCode, type, reason, attachmentBase64, replacementUserId }` | `{ request }` | F03 |
| `GET /api/employee/reports` | Daftar laporan tugas/patroli shift aktif atau riwayat | terautentikasi | `?scope=today\|all` | `{ reports, activeShift, posts }` | F04 |
| `POST /api/employee/reports` | Buat laporan tugas (wajib saat shift aktif, maks 3 foto, GPS) | terautentikasi | `{ level, category, locationName, description, photosBase64[], lat, lng }` | `{ report }` | F04 |

### Konsol Pengelola / Admin (F03, F04, F05, F06, F07)
| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| `GET /api/admin/dashboard` | KPI cards, distribusi pos, data grafik bulanan, antrean pengajuan & laporan terkini | pengelola | `?month=YYYY-MM` | `{ kpis, activeGuards, chartPerEmployee, chartDailyTrend, statusBreakdown, reportCategories, pendingLeaves, recentReports }` | F06 |
| `GET /api/admin/schedules` | Matriks jadwal seluruh pegawai untuk bulan terpilih | pengelola | `?month=YYYY-MM` | `{ employees, schedules, posts }` | F05 |
| `PUT /api/admin/schedules` | Simpan perubahan sel jadwal atau hasil Auto-Rotasi 3 shift | pengelola | `{ month, updates: [{ userId, date, shiftCode, postId }] }` | `{ updatedCount }` | F05 |
| `GET /api/admin/attendance` | Daftar absensi harian & apel untuk tanggal/filter tertentu | pengelola | `?date=YYYY-MM-DD&type=all\|harian\|apel` | `{ records, summary }` | F02 |
| `GET /api/admin/leave` | Daftar semua pengajuan + filter status & statistik | pengelola | `?status=all\|pending\|approved\|rejected&month=YYYY-MM` | `{ requests, counts }` | F03 |
| `PATCH /api/admin/leave/[id]` | Setujui (I/S/C/DL) atau tolak (A) pengajuan dan mutakhirkan absensi | pengelola | `{ decision: 'approved'\|'rejected', adminNote }` | `{ request }` | F03 |
| `GET /api/admin/reports` | Semua laporan tugas dengan filter tanggal, pegawai, tingkat, jenis | pengelola | `?date=&userId=&level=` | `{ reports }` | F04 |
| `PATCH /api/admin/reports/[id]` | Simpan catatan tindak lanjut pengelola pada laporan | pengelola | `{ adminNote }` | `{ report }` | F04 |
| `GET /api/admin/recap` | Rekap bulanan H/T/PC/I/S/C/DL/A + Apel + Laporan per pegawai & detail harian | pengelola | `?month=YYYY-MM&userId=` | `{ rows, totals, institution, documentNumber }` | F06 |
| `GET /api/admin/employees` | Daftar pegawai/satpam & lokasi pos | pengelola | — | `{ employees, posts }` | F07 |
| `POST /api/admin/employees` | Tambah pegawai baru (set `mustChangePassword=true`) | pengelola | `{ employeeId, name, role, unitOrRegu, postId, phone, tempPassword }` | `{ employee }` | F07 |
| `PATCH /api/admin/employees/[id]` | Ubah profil/pos/status aktif atau reset password sementara | pengelola | `{ ...fields, resetPassword? }` | `{ employee }` | F07 |
| `GET /api/admin/settings` | Pengaturan instansi, kop surat, Kepala Instansi, geofence & pos | pengelola | — | `{ institution, posts }` | F07 |
| `PUT /api/admin/settings` | Simpan identitas instansi, koordinat geofence, radius, aturan keamanan & pos | pengelola | `{ institution, posts }` | `{ institution, posts }` | F07 |
| `GET /api/files/[...path]` | Sajikan foto selfie/bukti/laporan secara privat | pemilik / pengelola | path parameter | binary image/pdf | F02–F04 |

## The parts that bite

- **Time zones (WIB / Asia/Jakarta):** Semua kalkulasi tanggal (`YYYY-MM-DD`), jam jendela shift, dan timestamp tampilan memakai zona waktu `Asia/Jakarta` (`UTC+7`) secara eksplisit di server, bukan UTC default atau jam HP klien.
- **Shift 3 lintas tengah malam:** Shift 3 pada tanggal `D` berlangsung `00:00–08:00 WIB`, tetapi tombol absen datang dibuka mulai `22:00 WIB` pada tanggal `D-1`. Helper jendela shift memetakan `22:00–23:59` tanggal `D-1` ke jadwal tanggal `D` shift `3`; sebaliknya Shift 2 (`16:00–00:00`) membuka jendela pulang pada `00:00–00:30` tanggal `D+1`.
- **Idempotency & Race Conditions:** Indeks unik `(userId, date, shiftCode, attendanceType)` pada tabel `Attendance` mencegah absen ganda ketika user mengetuk tombol dua kali atau koneksi lambat.
- **GPS Accuracy & Geofencing:** Rumus Haversine menghitung jarak akurat dalam meter ke titik pusat instansi atau pos penugasan; nilai akurasi perangkat ikut dicatat dan ditampilkan.
- **File size limits:** Foto selfie dan dokumentasi laporan dikompresi di klien melalui HTML5 Canvas (maks sisi 960px, JPEG kualitas 0.78) sebelum dikirim agar ukuran payload tetap ringan (< 250 KB).

## Build order

1. **Vertical slice:** Skema Prisma + seed instansi Banten (SMKN 3 Tangerang / Pemprov Banten) & 8 personil → Login (`S01`) → Beranda (`S03`) → Kamera Selfie & GPS (`S04`) → Absen Datang/Pulang/Apel tersimpan ke SQLite dan muncul di Beranda.
2. **Must-haves Pegawai:** Ganti Password (`S02`), Jadwal & Riwayat (`S05`), Laporan Tugas (`S06`), Pengajuan Izin/Sakit/Cuti/Dinas Luar (`S07`), Profil & Panduan PWA (`S08`).
3. **Must-haves Pengelola:** Dashboard Grafik (`S09`), Matriks Jadwal & Auto-Rotasi (`S10`), Absensi Harian & Apel (`S11`), Persetujuan Pengajuan (`S12`), Tinjauan Laporan (`S13`), Rekap Bulanan & Cetak PDF Kop Resmi (`S14`), Data Pegawai & Pos (`S15`), Pengaturan Instansi & Geofence (`S16`).
4. **Should-haves & Polish:** Export CSV, pencatatan kesiapan/perlengkapan, QR/Hash dokumen sah, pencarian global admin, lazy auto-evaluation status `PC`/`A`.
