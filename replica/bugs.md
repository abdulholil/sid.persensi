# Bug Report: SiPresensi Banten

Tidak ada bug S1 atau S2 yang tersisa setelah siklus uji E2E (`e2e/verify-flows.mjs`).

## Catatan Temuan & Perbaikan Selama Build
- **BUG-01 (S2 — Teratasi):** `next/font/google` gagal saat `next build` di lingkungan tanpa akses internet (`ENOTFOUND fonts.googleapis.com`). Diperbaiki dengan menggunakan font stack lokal di `src/app/layout.tsx` dan `src/app/globals.css`.
- **BUG-02 (S2 — Teratasi):** Anotasi TypeScript tersisa di `prisma/seed.mjs` menyebabkan `SyntaxError` saat `node prisma/seed.mjs`. Diperbaiki dan database berhasil di-seed.

## Ringkasan Pengujian (`e2e/verify-flows.mjs`)
- Total skenario dijalankan: 30 (16 halaman HTTP 200 + 14 kasus API/alur F01–F07)
- Lulus: 30
- Gagal: 0
- Bug terbuka S1/S2: 0
