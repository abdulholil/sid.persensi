# Component Specs: Vibrant Civic Sentinel

## Button
- variants: `primary` (bg accent-container `#1e40af`, text on-accent), `emerald` (bg success `#047857`, text on-success), `secondary` (bg surface, border `1.5px solid border`, text), `ghost` (transparent, text-muted), `danger` (bg danger `#ba1a1a`, text on-danger)
- sizes: `sm` (36px), `md` (44px), `lg` (54px mobile primary attendance CTA)
- states: default, hover, active, focus-visible (`2px` ring secondary), disabled (`opacity-50 pointer-events-none`), loading (spinner + preserved label)
- a11y: native `<button>`, `aria-busy` saat loading, target sentuh min `44px`
- used on: all screens

## ShiftHeroCard
- variants: `shift-1` (Pagi 135deg sky-gold), `shift-2` (Sore 135deg amber-coral), `shift-3` (Malam 135deg deep-slate-indigo), `reguler` (ASN Reguler royal-blue), `libur` (slate neutral)
- states: `open-checkin`, `checked-in`, `open-checkout`, `completed`, `locked`, `on-leave`
- contents: badge shift, jam WIB live (`JetBrains Mono` `tabular-nums`), status jendela presensi, kartu geofence radius, tombol aksi utama + tombol Presensi Apel
- used on: S03

## StatusBadge
- variants: `H` (Hadir), `T` (Terlambat), `PC` (Pulang Cepat), `T+PC`, `I` (Izin), `S` (Sakit), `C` (Cuti), `DL` (Dinas Luar), `A` (Alpa), `pending` (Menunggu), `approved` (Disetujui), `rejected` (Ditolak), `penting` (Penting/Darurat), `biasa` (Biasa/Rutin)
- tokens: pill `radius-pill`, height `26px`, `text-xs` uppercase `tracking-wider`
- used on: S03, S05, S06, S07, S09, S11, S12, S13, S14

## CameraSelfieHUD
- variants: `harian-datang`, `harian-pulang`, `apel`
- states: `requesting-permission`, `streaming`, `captured`, `permission-denied`, `fallback-upload`
- tokens: `aspect-square`, `radius-xl`, face-guide dashed ring, bottom watermark bar WIB + lokasi
- used on: S04

## GeofenceRadarCard
- states: `acquiring`, `valid` (distance <= radius), `out-of-radius` (distance > radius), `denied`
- displays: jarak ke titik pusat (meter), koordinat `JetBrains Mono`, akurasi GPS (`±m`), badge `VALID` / `DI LUAR RADIUS`
- used on: S03, S04, S16

## AppShellMobile & AppShellAdmin
- Mobile PWA: header (logo SVG orisinal + nama instansi + badge GPS + avatar profil), top PWA install banner, `max-w-[480px]` centered container, bottom-nav 5 tab (`Beranda`, `Jadwal`, `Laporan`, `Pengajuan`, `Profil`) fixed `64px`
- Admin Console: fixed `260px` sidebar desktop (collapsible drawer on mobile), topbar global search + live WIB clock badge + role switcher (`Mode Pegawai`) + avatar
- used on: S03–S16

## DataTable & OfficialKopPDF
- DataTable: sticky header `surface-muted`, `52px` rows, horizontal scroll responsive, expandable detail row
- OfficialKopPDF: A4 container (`@media print` bersih tanpa sidebar/topbar), header kop instansi Provinsi Banten + SVG lambang + garis ganda `2px`, tabel rekap H/T/PC/I/S/C/DL/A/Apel/Laporan, legenda kode, blok tanda tangan kiri (Pengelola) & kanan (Kepala Sekolah/Instansi) + QR/hash verifikasi
- used on: S10, S11, S12, S14, S15
