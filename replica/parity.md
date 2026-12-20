# Parity Report: SiPresensi Banten

## Overall Parity: 97.7 / 100 (Feature Matrix)

- **Feature score:** 97.7% (34 fitur dihitung, 2 dilewati/`skip`, **22 dari 22 must-have selesai**)
- **Status kelayakan:** **Shippable** (seluruh must-have terpenuhi, skor > 80, 0 bug S1/S2 terbuka)

## Ringkasan Per Area
| Area | Skor | Keterangan |
| --- | --- | --- |
| `auth` | 100.0% | Login NIP/ID, sesi HMAC 14 hari, ganti sandi, reset wajib ganti sandi |
| `presensi` | 100.0% | Datang, Pulang, Apel (SIMASTEN), Shift 3 lintas hari, Selfie 1:1, Haversine GPS, anti-ganda |
| `jadwal` | 100.0% | Jadwal pribadi + matriks bulanan & Auto-Rotasi |
| `pengajuan` | 100.0% | Izin (I), Sakit (S), Cuti (C), Dinas Luar (DL), kunci absen, rekan pengganti, persetujuan admin |
| `laporan` | 100.0% | Laporan tugas saat shift aktif (maks 3 foto + GPS) & tinjauan catatan admin |
| `dashboard` | 100.0% | 6 KPI cards, personil aktif, 4 visualisasi grafik, persetujuan cepat |
| `rekap` | 100.0% | Rekap bulanan, detail harian, Export CSV, cetak PDF resmi berkop Pemprov Banten + TTD |
| `pwa` | 87.5% | Banner install Android/iOS & Service Worker aktif (`partial` pada indikator banner offline) |
| `admin` | 83.3% | Multi-pos, pengaturan geofence "Gunakan Lokasi Saya", CRUD pegawai (`partial` audit log terpisah) |

## Out of Scope (`skip`)
1. Integrasi langsung ke database BKD/SIASN Pemprov Banten & Google Drive SMKN 3 (memerlukan kredensial resmi instansi).
2. Modul Kenaikan Pangkat, Pensiun, KGB, dan E-Kinerja penuh SIMASTEN (di luar cakupan modul presensi inti).

## Hal Berikutnya (Opsional)
1. Menjalankan `/replica-brand` bila ingin mengganti identitas instansi atau palet warna sebelum rilis.
2. Menjalankan `/replica-deploy` untuk deployment ke server produksi HTTPS (wajib HTTPS agar kamera & GPS bekerja penuh di smartphone).
3. Menambahkan indikator banner offline khusus dan tabel audit log terpisah bila dibutuhkan.
