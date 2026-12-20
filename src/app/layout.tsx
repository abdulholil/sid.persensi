import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegister } from "@/components/ui/PwaRegister";

export const metadata: Metadata = {
  title: "SiPresensi Banten — Sistem Presensi & Keamanan Instansi",
  description:
    "Aplikasi presensi pegawai dan petugas instansi Provinsi Banten berbasis swafoto, geotagging GPS, presensi apel, cuti/dinas luar, dan rekap resmi.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SiPresensi",
  },
};

export const viewport: Viewport = {
  themeColor: "#00288e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen antialiased">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
