"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  MapPin,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/shell/AdminShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getWibParts } from "@/lib/wib";

interface DashboardData {
  serverTimeMs?: number;
  month: string;
  currentUser?: { name: string; employeeId: string; mustChangePassword?: boolean };
  institution: { name: string; radiusMeters: number } | null;
  kpis: {
    onDutyCount: number;
    totalPosts: number;
    todayHadir: number;
    todayTerlambat: number;
    waitingShift: number;
    pendingLeavesCount: number;
    urgentReportsCount: number;
  };
  activePersonnel: Array<{
    userId: string;
    name: string;
    employeeId: string;
    postName: string;
    shiftCode: string;
    status: string;
    checkInAt: string | null;
    distanceM: number | null;
  }>;
  perEmployee: Array<{
    userId: string;
    name: string;
    H: number;
    T: number;
    PC: number;
    I: number;
    S: number;
    C: number;
    DL: number;
    A: number;
    total: number;
  }>;
  breakdown: Record<string, number>;
  disciplineIndex: number;
  totalMonthRecords: number;
  dailyTrend: Array<{ date: string; hadir: number; terlambat: number; absen: number }>;
  reportCategories: Array<{ category: string; count: number }>;
  totalMonthReports: number;
  pendingLeaves: Array<{
    id: string;
    date: string;
    shiftCode: string;
    type: string;
    reason: string;
    user: { name: string; employeeId: string; post: { name: string } | null };
  }>;
  recentReports: Array<{
    id: string;
    date: string;
    level: string;
    category: string;
    locationName: string;
    description: string;
    adminNote: string;
    user: { name: string };
  }>;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [month, setMonth] = useState(() => getWibParts().monthKey);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadDashboard = useCallback(
    async (targetMonth: string) => {
      const res = await fetch(`/api/admin/dashboard?month=${targetMonth}`);
      if (res.status === 401) {
        await fetch("/api/auth/logout", { method: "POST" });
        router.replace("/login");
        return;
      }
      if (res.status === 403) {
        router.replace("/");
        return;
      }
      const d: DashboardData = await res.json();
      if (d.currentUser?.mustChangePassword) {
        router.replace("/profil/password?wajib=1");
        return;
      }
      setData(d);
    },
    [router]
  );

  useEffect(() => {
    loadDashboard(month);
  }, [loadDashboard, month]);

  const handleDecision = async (id: string, decision: "approved" | "rejected") => {
    setBusyId(id);
    await fetch(`/api/admin/leave/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        decision,
        adminNote:
          decision === "approved"
            ? "Disetujui cepat dari dashboard"
            : "Ditolak oleh pengelola",
      }),
    });
    setBusyId(null);
    await loadDashboard(month);
  };

  const q = search.trim().toLowerCase();
  const filteredEmployees =
    data?.perEmployee.filter((e) => !q || e.name.toLowerCase().includes(q)) ?? [];

  // SVG Trend polyline points
  const trend = data?.dailyTrend ?? [];
  const maxTrend = Math.max(1, ...trend.map((t) => t.hadir + t.terlambat));
  const polyPoints = trend
    .map((t, idx) => {
      const x = trend.length <= 1 ? 10 : 10 + (idx / (trend.length - 1)) * 340;
      const y = 110 - ((t.hadir + t.terlambat) / maxTrend) * 90;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <AdminShell
      institutionName={data?.institution?.name}
      radiusMeters={data?.institution?.radiusMeters}
      userName={data?.currentUser?.name}
      serverTimeMs={data?.serverTimeMs}
      searchQuery={search}
      onSearchChange={setSearch}
    >
      {!data ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-32 rounded-3xl bg-slate-200" />
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-200" />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Hero Header */}
          <section className="rounded-3xl bg-gradient-to-r from-[#00288e] via-[#1e40af] to-[#0058be] text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#6ffbbe]">
                Operasional Aktif • {data.institution?.name}
              </div>
              <h1 className="text-2xl font-extrabold">
                Konsol Pengawasan Kehadiran & Tugas
              </h1>
              <p className="text-sm text-white/85 max-w-2xl">
                Pantau kedisiplinan personil, presensi selfie + GPS, pengajuan
                izin/cuti/dinas luar, dan laporan harian secara terpadu.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                aria-label="Filter bulan dashboard"
                className="h-10 px-3 rounded-xl bg-white text-[#131b2e] text-sm font-bold"
              />
              <Link
                href="/admin/rekap"
                className="h-10 px-4 rounded-xl bg-[#6ffbbe] text-[#002113] text-sm font-extrabold flex items-center"
              >
                Export PDF
              </Link>
            </div>
          </section>

          {/* 6 KPI Cards */}
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="text-[11px] font-bold uppercase text-[#444653] flex items-center justify-between">
                <span>Bertugas Kini</span>
                <Users className="w-4 h-4 text-[#00288e]" />
              </div>
              <div className="text-2xl font-extrabold text-[#131b2e] mt-2 tabular-nums">
                {data.kpis.onDutyCount}
                <span className="text-xs font-medium text-[#444653]">
                  {" "}
                  / {data.kpis.totalPosts} Pos
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#ecfdf5] border border-[#a7f3d0] p-4">
              <div className="text-[11px] font-bold uppercase text-[#065f46] flex items-center justify-between">
                <span>Hadir Hari Ini</span>
                <CheckCircle2 className="w-4 h-4 text-[#047857]" />
              </div>
              <div className="text-2xl font-extrabold text-[#065f46] mt-2 tabular-nums">
                {data.kpis.todayHadir}
              </div>
            </div>

            <div className="rounded-2xl bg-[#fffbeb] border border-[#fde68a] p-4">
              <div className="text-[11px] font-bold uppercase text-[#92400e] flex items-center justify-between">
                <span>Terlambat</span>
                <Clock className="w-4 h-4 text-[#b45309]" />
              </div>
              <div className="text-2xl font-extrabold text-[#92400e] mt-2 tabular-nums">
                {data.kpis.todayTerlambat}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="text-[11px] font-bold uppercase text-[#444653] flex items-center justify-between">
                <span>Belum Absen</span>
                <Clock className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-2xl font-extrabold text-[#131b2e] mt-2 tabular-nums">
                {data.kpis.waitingShift}
              </div>
            </div>

            <Link
              href="/admin/pengajuan"
              className="rounded-2xl bg-[#eef2ff] border border-[#c7d2fe] p-4 hover:border-[#00288e] transition"
            >
              <div className="text-[11px] font-bold uppercase text-[#3730a3] flex items-center justify-between">
                <span>Antre Izin/DL</span>
                <FileCheck2 className="w-4 h-4 text-[#3730a3]" />
              </div>
              <div className="text-2xl font-extrabold text-[#3730a3] mt-2 tabular-nums">
                {data.kpis.pendingLeavesCount}
              </div>
            </Link>

            <Link
              href="/admin/laporan"
              className="rounded-2xl bg-[#fef2f2] border border-[#fecaca] p-4 hover:border-[#ba1a1a] transition"
            >
              <div className="text-[11px] font-bold uppercase text-[#991b1b] flex items-center justify-between">
                <span>Laporan Penting</span>
                <ShieldAlert className="w-4 h-4 text-[#ba1a1a]" />
              </div>
              <div className="text-2xl font-extrabold text-[#991b1b] mt-2 tabular-nums">
                {data.kpis.urgentReportsCount}
              </div>
            </Link>
          </section>

          {/* Active Personnel Strip */}
          <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#131b2e]">
                Personil Sedang Bertugas Saat Ini
              </h2>
              <Link
                href="/admin/absensi"
                className="text-xs font-bold text-[#0058be] hover:underline"
              >
                Lihat Absensi Harian →
              </Link>
            </div>
            {data.activePersonnel.length === 0 ? (
              <div className="text-xs text-[#444653] py-2">
                Belum ada personil yang tercatat aktif dalam jendela shift saat ini.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {data.activePersonnel.map((p) => (
                  <div
                    key={p.userId}
                    className="rounded-xl bg-[#f8fafc] border border-slate-200 p-3 flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-[#131b2e]">
                        {p.postName}
                      </div>
                      <div className="text-sm font-bold text-[#00288e]">
                        {p.name} ({p.employeeId})
                      </div>
                      <div className="text-[11px] text-[#444653] flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-[#047857]" />
                        <span>
                          Shift {p.shiftCode} • Jarak {p.distanceM ?? 0}m
                        </span>
                      </div>
                    </div>
                    <StatusBadge code={p.status} />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Charts Row 1 */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Stacked Bar per Employee */}
            <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-[#131b2e]">
                    Distribusi Kehadiran per Pegawai
                  </h2>
                  <p className="text-xs text-[#444653]">
                    Akumulasi status H, T, PC, I/S/C/DL, dan A bulan {data.month}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                  <span className="text-[#065f46]">■ H</span>
                  <span className="text-[#b45309]">■ T</span>
                  <span className="text-[#9a3412]">■ PC</span>
                  <span className="text-[#3730a3]">■ I/S/C/DL</span>
                  <span className="text-[#991b1b]">■ A</span>
                </div>
              </div>

              <div className="space-y-2.5">
                {filteredEmployees.map((emp) => {
                  const tot = Math.max(1, emp.total);
                  const leaveSum = emp.I + emp.S + emp.C + emp.DL;
                  return (
                    <div key={emp.userId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#131b2e]">{emp.name}</span>
                        <span className="font-mono-data text-[11px] text-[#444653]">
                          H:{emp.H} T:{emp.T} PC:{emp.PC} I/S/C/DL:{leaveSum} A:{emp.A}
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-slate-100 overflow-hidden flex">
                        <div
                          style={{ width: `${(emp.H / tot) * 100}%` }}
                          className="bg-[#10b981]"
                        />
                        <div
                          style={{ width: `${(emp.T / tot) * 100}%` }}
                          className="bg-[#f59e0b]"
                        />
                        <div
                          style={{ width: `${(emp.PC / tot) * 100}%` }}
                          className="bg-[#f97316]"
                        />
                        <div
                          style={{ width: `${(leaveSum / tot) * 100}%` }}
                          className="bg-[#6366f1]"
                        />
                        <div
                          style={{ width: `${(emp.A / tot) * 100}%` }}
                          className="bg-[#ef4444]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Discipline Index Donut */}
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#131b2e]">
                  Indeks Kedisiplinan
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#d1fae5] text-[#065f46] text-[11px] font-bold">
                  {data.disciplineIndex >= 90 ? "Amat Baik" : "Perlu Pantau"}
                </span>
              </div>

              <div className="flex items-center gap-5">
                <div className="relative w-28 h-28 shrink-0">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="12"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="12"
                      strokeDasharray={`${(data.disciplineIndex / 100) * 251.2} 251.2`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-extrabold text-[#131b2e] tabular-nums">
                      {data.disciplineIndex}%
                    </span>
                    <span className="text-[9px] font-bold uppercase text-[#444653]">
                      Disiplin
                    </span>
                  </div>
                </div>

                <div className="flex-1 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#065f46] font-semibold">● Hadir Tepat</span>
                    <strong className="tabular-nums">{data.breakdown.H ?? 0}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#92400e] font-semibold">● Terlambat</span>
                    <strong className="tabular-nums">{data.breakdown.T ?? 0}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#9a3412] font-semibold">● Pulang Cepat</span>
                    <strong className="tabular-nums">{data.breakdown.PC ?? 0}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#3730a3] font-semibold">● Izin/Sakit/C/DL</span>
                    <strong className="tabular-nums">
                      {(data.breakdown.I ?? 0) +
                        (data.breakdown.S ?? 0) +
                        (data.breakdown.C ?? 0) +
                        (data.breakdown.DL ?? 0)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#991b1b] font-semibold">● Alpa</span>
                    <strong className="tabular-nums">{data.breakdown.A ?? 0}</strong>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Charts Row 2 */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-[#131b2e]">
                Tren Kehadiran Harian
              </h2>
              {trend.length === 0 ? (
                <div className="h-32 flex items-center justify-center text-xs text-[#444653]">
                  Belum ada catatan kehadiran bulan ini.
                </div>
              ) : (
                <svg viewBox="0 0 360 130" className="w-full h-36">
                  <line x1="10" y1="110" x2="350" y2="110" stroke="#e2e8f0" />
                  <polyline
                    fill="none"
                    stroke="#1e40af"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polyPoints}
                  />
                  {trend.map((t, idx) => {
                    const x =
                      trend.length <= 1 ? 10 : 10 + (idx / (trend.length - 1)) * 340;
                    const y = 110 - ((t.hadir + t.terlambat) / maxTrend) * 90;
                    return (
                      <circle key={t.date} cx={x} cy={y} r="3.5" fill="#0058be" />
                    );
                  })}
                </svg>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#131b2e]">
                  Kategori Laporan Tugas ({data.totalMonthReports})
                </h2>
                <Link
                  href="/admin/laporan"
                  className="text-xs font-bold text-[#0058be] hover:underline"
                >
                  Lihat Jurnal →
                </Link>
              </div>
              {data.reportCategories.length === 0 ? (
                <div className="text-xs text-[#444653] py-6 text-center">
                  Belum ada laporan tugas bulan ini.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.reportCategories.map((c) => (
                    <div key={c.category} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>{c.category}</span>
                        <span className="tabular-nums">{c.count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-[#1e40af] rounded-full"
                          style={{
                            width: `${(c.count / Math.max(1, data.totalMonthReports)) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Bottom Lists: Pending Leaves + Recent Reports */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#131b2e]">
                  Pengajuan Menunggu Persetujuan
                </h2>
                <Link
                  href="/admin/pengajuan"
                  className="text-xs font-bold text-[#0058be] hover:underline"
                >
                  Kelola Semua →
                </Link>
              </div>

              {data.pendingLeaves.length === 0 ? (
                <div className="text-xs text-[#444653] py-4 text-center">
                  Semua pengajuan telah diproses.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.pendingLeaves.map((l) => (
                    <div
                      key={l.id}
                      className="rounded-xl bg-[#f8fafc] border border-slate-200 p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-extrabold text-[#131b2e]">
                            {l.user.name}{" "}
                            <span className="font-mono-data text-xs text-[#444653]">
                              ({l.user.employeeId})
                            </span>
                          </div>
                          <div className="text-xs text-[#444653]">
                            {l.date} • Shift {l.shiftCode} • {l.reason}
                          </div>
                        </div>
                        <StatusBadge code={l.type} />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={busyId === l.id}
                          onClick={() => handleDecision(l.id, "rejected")}
                          className="px-3 py-1.5 rounded-lg bg-[#fee2e2] text-[#991b1b] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Tolak (A)
                        </button>
                        <button
                          type="button"
                          disabled={busyId === l.id}
                          onClick={() => handleDecision(l.id, "approved")}
                          className="px-3 py-1.5 rounded-lg bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Setujui ({l.type})
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#131b2e]">
                  5 Laporan Tugas Terbaru
                </h2>
                <Link
                  href="/admin/laporan"
                  className="text-xs font-bold text-[#0058be] hover:underline"
                >
                  Semua Laporan →
                </Link>
              </div>
              <div className="space-y-2.5">
                {data.recentReports.map((r) => (
                  <div
                    key={r.id}
                    className={`rounded-xl border p-3.5 space-y-1 ${
                      r.level === "penting"
                        ? "bg-[#fef2f2] border-[#fecaca]"
                        : "bg-[#f8fafc] border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-extrabold text-[#131b2e] flex items-center gap-1.5">
                        {r.level === "penting" && (
                          <AlertTriangle className="w-3.5 h-3.5 text-[#ba1a1a]" />
                        )}
                        <span>
                          {r.category} — {r.user.name}
                        </span>
                      </div>
                      <StatusBadge code={r.level} />
                    </div>
                    <p className="text-xs text-[#444653] line-clamp-2">
                      {r.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </AdminShell>
  );
}
