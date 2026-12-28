"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, RefreshCw, Save } from "lucide-react";
import { AdminShell } from "@/components/shell/AdminShell";

interface EmployeeRow {
  id: string;
  employeeId: string;
  name: string;
  positionTitle: string;
  postId: string | null;
  post: { name: string } | null;
}

interface ScheduleEntry {
  userId: string;
  date: string;
  shiftCode: string;
}

const CYCLE = ["1", "2", "3", "R", "L"];

const CELL_STYLE: Record<string, string> = {
  "1": "bg-[#fef3c7] text-[#92400e] border-[#fde68a]",
  "2": "bg-[#d1fae5] text-[#065f46] border-[#a7f3d0]",
  "3": "bg-[#1e293b] text-white border-[#0f172a]",
  R: "bg-[#eaedff] text-[#00288e] border-[#c7d2fe]",
  L: "bg-slate-100 text-slate-500 border-slate-200",
};

export default function AdminJadwalPage() {
  const router = useRouter();
  const [month, setMonth] = useState("");
  const [todayWib, setTodayWib] = useState("");
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [grid, setGrid] = useState<Map<string, string>>(new Map());
  const [dirty, setDirty] = useState<Map<string, { userId: string; date: string; shiftCode: string }>>(
    new Map()
  );
  const [institutionName, setInstitutionName] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const loadSchedules = useCallback(
    async (targetMonth?: string) => {
      const q = targetMonth ? `?month=${targetMonth}` : "";
      const res = await fetch(`/api/admin/schedules${q}`);
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (res.status === 403) {
        router.replace("/");
        return;
      }
      const d = await res.json();
      setMonth(d.month);
      setTodayWib(d.todayWib);
      setEmployees(d.employees || []);
      setInstitutionName(d.institution?.name || "");
      const m = new Map<string, string>();
      for (const s of (d.schedules || []) as ScheduleEntry[]) {
        m.set(`${s.userId}|${s.date}`, s.shiftCode);
      }
      setGrid(m);
      setDirty(new Map());
    },
    [router]
  );

  useEffect(() => {
    loadSchedules(month || undefined);
  }, [loadSchedules, month]);

  const [yNum, mNum] = (month || "2026-12").split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(yNum, mNum, 0)).getUTCDate();
  const dates = Array.from({ length: daysInMonth }, (_, i) => {
    const day = String(i + 1).padStart(2, "0");
    return `${yNum}-${String(mNum).padStart(2, "0")}-${day}`;
  });

  const cycleCell = (userId: string, date: string) => {
    const key = `${userId}|${date}`;
    const cur = grid.get(key) ?? "L";
    const next = CYCLE[(CYCLE.indexOf(cur) + 1) % CYCLE.length];
    const nextGrid = new Map(grid);
    nextGrid.set(key, next);
    setGrid(nextGrid);

    const nextDirty = new Map(dirty);
    nextDirty.set(key, { userId, date, shiftCode: next });
    setDirty(nextDirty);
    setSavedMsg(null);
  };

  const handleAutoRotate = () => {
    const pattern = ["1", "1", "2", "2", "3", "3", "L"];
    const nextGrid = new Map(grid);
    const nextDirty = new Map(dirty);
    employees.forEach((emp, empIdx) => {
      const isAsn = emp.positionTitle.toLowerCase().includes("asn");
      dates.forEach((date, dIdx) => {
        const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
        const code = isAsn
          ? dow === 0 || dow === 6
            ? "L"
            : "R"
          : pattern[(dIdx + empIdx * 2) % pattern.length];
        const key = `${emp.id}|${date}`;
        nextGrid.set(key, code);
        nextDirty.set(key, { userId: emp.id, date, shiftCode: code });
      });
    });
    setGrid(nextGrid);
    setDirty(nextDirty);
    setSavedMsg(null);
  };

  const handleSave = async () => {
    if (dirty.size === 0) return;
    setSaving(true);
    const updates = Array.from(dirty.values());
    const res = await fetch("/api/admin/schedules", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month, updates }),
    });
    setSaving(false);
    if (res.ok) {
      setDirty(new Map());
      setSavedMsg(`${updates.length} sel jadwal berhasil disimpan.`);
    }
  };

  return (
    <AdminShell institutionName={institutionName}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#131b2e]">
              Pengaturan & Matriks Jadwal Shift
            </h1>
            <p className="text-xs text-[#444653]">
              Klik sel tanggal untuk mengubah kode shift (1 → 2 → 3 → R → L), lalu
              Simpan Jadwal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold"
            />
            <button
              type="button"
              onClick={handleAutoRotate}
              className="h-10 px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#131b2e] inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-[#0058be]" />
              Auto-Rotasi 3 Shift
            </button>
            <button
              type="button"
              disabled={dirty.size === 0 || saving}
              onClick={handleSave}
              className="h-10 px-4 rounded-xl bg-[#00288e] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? "Menyimpan..."
                  : `Simpan Jadwal${dirty.size > 0 ? ` (${dirty.size})` : ""}`}
              </span>
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { code: "1", title: "Shift 1 Pagi", sub: "08:00–16:00 WIB" },
            { code: "2", title: "Shift 2 Sore", sub: "16:00–00:00 WIB" },
            { code: "3", title: "Shift 3 Malam", sub: "00:00–08:00 WIB" },
            { code: "R", title: "Reguler ASN", sub: "07:30–16:00 WIB" },
            { code: "L", title: "Lepas Piket", sub: "Libur / Off" },
          ].map((l) => (
            <div
              key={l.code}
              className="rounded-xl bg-white border border-slate-200 p-2.5 flex items-center gap-2.5"
            >
              <span
                className={`w-8 h-8 rounded-lg border font-extrabold text-xs flex items-center justify-center shrink-0 ${CELL_STYLE[l.code]}`}
              >
                {l.code}
              </span>
              <div>
                <div className="text-xs font-bold text-[#131b2e]">{l.title}</div>
                <div className="text-[10px] text-[#444653]">{l.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {savedMsg && (
          <div className="rounded-xl bg-[#d1fae5] border border-[#a7f3d0] text-[#065f46] px-4 py-2.5 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{savedMsg}</span>
          </div>
        )}

        {/* Matrix Grid */}
        <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto shadow-xs">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#f8fafc] border-b border-slate-200">
                <th className="sticky left-0 z-10 bg-[#f8fafc] text-left px-4 py-3 font-extrabold text-[#131b2e] min-w-[180px] border-r border-slate-200">
                  Personil / Pegawai
                </th>
                {dates.map((d) => {
                  const dayNum = d.slice(-2);
                  const isToday = d === todayWib;
                  return (
                    <th
                      key={d}
                      className={`px-1.5 py-2 text-center font-mono-data min-w-[36px] ${
                        isToday ? "bg-[#eaedff] text-[#00288e]" : "text-[#444653]"
                      }`}
                    >
                      {dayNum}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50/70">
                  <td className="sticky left-0 z-10 bg-white px-4 py-2.5 border-r border-slate-200">
                    <div className="font-bold text-[#131b2e] truncate max-w-[160px]">
                      {emp.name}
                    </div>
                    <div className="text-[10px] text-[#444653] truncate">
                      {emp.employeeId} • {emp.post?.name ?? "Umum"}
                    </div>
                  </td>
                  {dates.map((d) => {
                    const code = grid.get(`${emp.id}|${d}`) ?? "L";
                    return (
                      <td key={d} className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => cycleCell(emp.id, d)}
                          title={`${emp.name} (${d}): Shift ${code}`}
                          className={`w-7 h-7 rounded-lg border text-[11px] font-extrabold transition hover:scale-105 cursor-pointer ${
                            CELL_STYLE[code] ?? CELL_STYLE.L
                          }`}
                        >
                          {code}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
