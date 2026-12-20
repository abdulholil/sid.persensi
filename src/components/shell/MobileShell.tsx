"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  FilePlus2,
  Fingerprint,
  LayoutDashboard,
  MapPin,
  ShieldCheck,
  UserCircle2,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { PwaInstallBanner } from "@/components/ui/PwaInstallBanner";

interface MobileShellProps {
  institutionName?: string;
  userRole?: string;
  gpsActive?: boolean;
  children: React.ReactNode;
}

const TABS = [
  { href: "/", label: "Beranda", icon: Fingerprint },
  { href: "/jadwal", label: "Jadwal", icon: CalendarDays },
  { href: "/laporan", label: "Laporan", icon: ShieldCheck },
  { href: "/pengajuan", label: "Pengajuan", icon: FilePlus2 },
  { href: "/profil", label: "Profil", icon: UserCircle2 },
];

export function MobileShell({
  institutionName = "SMK Negeri 3 Tangerang",
  userRole,
  gpsActive = true,
  children,
}: MobileShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#faf8ff] flex flex-col">
      <PwaInstallBanner />

      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-[480px] mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <BrandLogo className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-[#131b2e] leading-tight truncate">
                SiPresensi Banten
              </div>
              <div className="text-[11px] font-medium text-[#444653] truncate">
                {institutionName}
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            {userRole === "pengelola" && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#eaedff] text-[#00288e] text-[11px] font-bold hover:bg-[#dde1ff] transition"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Admin</span>
              </Link>
            )}
            <span
              title={gpsActive ? "Layanan GPS siap" : "GPS belum aktif"}
              className={`w-9 h-9 rounded-full flex items-center justify-center border ${
                gpsActive
                  ? "bg-[#ecfdf5] border-[#a7f3d0] text-[#047857]"
                  : "bg-slate-100 border-slate-200 text-slate-500"
              }`}
            >
              <MapPin className="w-4 h-4" />
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[480px] w-full mx-auto px-4 pt-4 pb-24">
        {children}
      </main>

      <nav
        aria-label="Navigasi Utama Pegawai"
        className="no-print fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 shadow-[0_-4px_12px_0_rgba(15,23,42,0.06)]"
      >
        <div className="max-w-[480px] mx-auto h-16 px-2 grid grid-cols-5 items-center">
          {TABS.map((tab) => {
            const active =
              tab.href === "/"
                ? pathname === "/" || pathname.startsWith("/presensi")
                : pathname.startsWith(tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition ${
                  active
                    ? "text-[#00288e]"
                    : "text-[#444653] hover:text-[#131b2e]"
                }`}
              >
                <span
                  className={`px-3 py-1 rounded-full transition ${
                    active ? "bg-[#eaedff]" : ""
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span
                  className={`text-[11px] leading-none ${
                    active ? "font-bold" : "font-medium"
                  }`}
                >
                  {tab.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
