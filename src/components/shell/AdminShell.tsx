"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarRange,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldAlert,
  Smartphone,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

interface AdminShellProps {
  institutionName?: string;
  radiusMeters?: number;
  userName?: string;
  serverTimeMs?: number;
  searchQuery?: string;
  onSearchChange?: (val: string) => void;
  children: React.ReactNode;
}

let cachedClockOffsetMs: number | null = null;

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/jadwal", label: "Jadwal Shift", icon: CalendarRange },
  { href: "/admin/absensi", label: "Absensi & Apel", icon: ClipboardCheck },
  { href: "/admin/pengajuan", label: "Izin, Cuti & DL", icon: FileCheck2 },
  { href: "/admin/laporan", label: "Laporan Tugas", icon: ShieldAlert },
  { href: "/admin/rekap", label: "Rekap & Export PDF", icon: FileSpreadsheet },
  { href: "/admin/pegawai", label: "Data Pegawai & Pos", icon: Users },
  { href: "/admin/pengaturan", label: "Pengaturan Instansi", icon: Settings },
];

export function AdminShell({
  institutionName = "SMK Negeri 3 Tangerang",
  radiusMeters = 80,
  userName = "Pengelola",
  serverTimeMs,
  searchQuery = "",
  onSearchChange,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [wibTime, setWibTime] = useState("--:--:--");

  useEffect(() => {
    if (typeof serverTimeMs === "number") {
      cachedClockOffsetMs = serverTimeMs - Date.now();
    } else if (cachedClockOffsetMs === null) {
      fetch("/api/clock")
        .then((r) => r.json())
        .then((d) => {
          if (d.serverTimeMs) cachedClockOffsetMs = d.serverTimeMs - Date.now();
        })
        .catch(() => {});
    }

    const tick = () => {
      const wib = new Date(Date.now() + (cachedClockOffsetMs ?? 0) + 7 * 3600 * 1000);
      const h = String(wib.getUTCHours()).padStart(2, "0");
      const m = String(wib.getUTCMinutes()).padStart(2, "0");
      const s = String(wib.getUTCSeconds()).padStart(2, "0");
      setWibTime(`${h}:${m}:${s} WIB`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [serverTimeMs]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
        <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
          <BrandLogo className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-[#131b2e] truncate">
              {institutionName}
            </div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#0058be]">
              Konsol Presensi
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#065f46]">
          <span className="w-2 h-2 rounded-full bg-[#10b981]" />
          Sistem Portal Aktif
        </span>
        <span className="font-mono-data text-[11px] text-[#444653]">v2.4</span>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Menu Pengelola">
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition ${
                active
                  ? "bg-[#00288e] text-white font-semibold shadow-sm"
                  : "text-[#444653] hover:bg-[#f2f3ff] hover:text-[#131b2e] font-medium"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 m-3 rounded-xl bg-[#f2f3ff] border border-[#dce1ff] space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#444653]">Radius Presensi</span>
          <span className="font-bold text-[#047857]">{radiusMeters} Meter</span>
        </div>
        <div className="h-1.5 rounded-full bg-[#d2d9f4] overflow-hidden">
          <div className="h-full w-3/4 bg-[#047857] rounded-full" />
        </div>
        <div className="text-[11px] text-[#444653] truncate">
          Geofence Aktif • {institutionName}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#faf8ff] flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-[260px] lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-20">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-[270px] bg-white h-full shadow-2xl z-10">
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex-1 lg:pl-[260px] flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 h-16 px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative max-w-md w-full hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder="Cari nama pegawai, NIP, tanggal, atau pos..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-[#f8fafc] text-sm text-[#131b2e] focus:outline-none focus:ring-2 focus:ring-[#0058be] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f2f3ff] border border-[#dce1ff] text-xs font-semibold text-[#131b2e]">
              <Clock className="w-3.5 h-3.5 text-[#0058be]" />
              <span className="font-mono-data">{wibTime}</span>
            </div>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-[#131b2e] hover:bg-slate-50 transition"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#00288e]" />
              <span className="hidden sm:inline">Mode Pegawai</span>
            </Link>

            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="text-right hidden sm:block">
                <div className="text-xs font-bold text-[#131b2e] leading-tight">
                  {userName}
                </div>
                <div className="text-[11px] text-[#444653]">Pengelola Instansi</div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Keluar dari akun"
                className="p-2 rounded-xl border border-slate-200 text-[#ba1a1a] hover:bg-[#fee2e2] transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
