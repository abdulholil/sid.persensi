"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  Camera,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Moon,
  Sun,
  Sunset,
} from "lucide-react";
import { MobileShell } from "@/components/shell/MobileShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getWibParts } from "@/lib/wib";

interface ScheduleItem {
  id: string;
  date: string;
  shiftCode: string;
  post: { name: string } | null;
}

interface AttendanceItem {
  id: string;
  date: string;
  shiftCode: string;
  attendanceType: string;
  status: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  checkInPhoto: string | null;
  checkOutPhoto: string | null;
  checkInDistanceM: number | null;
  checkInLat: number | null;
  checkInLng: number | null;
  lateMinutes: number;
  note: string;
}

const SHIFT_LABEL: Record<string, { name: string; hours: string }> = {
  "1": { name: "Shift 1 (Pagi)", hours: "08:00 – 16:00 WIB" },
  "2": { name: "Shift 2 (Sore)", hours: "16:00 – 00:00 WIB" },
  "3": { name: "Shift 3 (Malam)", hours: "00:00 – 08:00 WIB" },
  R: { name: "Reguler ASN", hours: "07:30 – 16:00 WIB" },
  L: { name: "Lepas Piket / Libur", hours: "Bebas Tugas" },
};

function fmtTime(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(
    d.getUTCMinutes()
  ).padStart(2, "0")} WIB`;
}

export default function JadwalPage() {
  const router = useRouter();
  const [month, setMonth] = useState(() => getWibParts().monthKey);
  const [todayWib, setTodayWib] = useState(() => getWibParts().dateStr);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [attendances, setAttendances] = useState<AttendanceItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const query = month ? `?month=${month}` : "";
    fetch(`/api/employee/schedule${query}`)
      .then(async (r) => {
        if (r.status === 401) {
          router.replace("/login");
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (!d) return;
        setTodayWib(d.todayWib);
        setSchedules(d.schedules);
        setAttendances(d.attendances);
        setCounts(d.counts);
        setLoading(false);
      });
  }, [month, router]);

  const attByDateShift = useMemo(() => {
    const map = new Map<string, AttendanceItem>();
    for (const a of attendances) {
      if (a.attendanceType === "harian") {
        map.set(`${a.date}:${a.shiftCode}`, a);
      }
    }
    return map;
  }, [attendances]);

  const apelByDate = useMemo(() => {
    const map = new Map<string, AttendanceItem>();
    for (const a of attendances) {
      if (a.attendanceType === "apel") {
        map.set(a.date, a);
      }
    }
    return map;
  }, [attendances]);

  const filtered = schedules.filter((s) =>
    filter === "all" ? true : s.shiftCode === filter
  );

  return (
    <MobileShell>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold text-[#131b2e]">
              Jadwal & Riwayat
            </h1>
            <p className="text-xs text-[#444653]">
              Daftar tugas terjadwal serta catatan kehadiran & apel Anda.
            </p>
          </div>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Pilih bulan jadwal"
            className="h-9 px-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#131b2e]"
          />
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { id: "all", label: `Semua (${schedules.length})` },
            { id: "1", label: `Shift 1 (${counts["1"] ?? 0})` },
            { id: "2", label: `Shift 2 (${counts["2"] ?? 0})` },
            { id: "3", label: `Shift 3 (${counts["3"] ?? 0})` },
            { id: "R", label: `Reguler (${counts.R ?? 0})` },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilter(c.id)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                filter === c.id
                  ? "bg-[#00288e] text-white"
                  : "bg-white border border-slate-200 text-[#444653]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Summary 4-Grid */}
        <div className="grid grid-cols-4 gap-2">
          <div className="rounded-2xl bg-[#fffbeb] border border-[#fde68a] p-2.5 text-center">
            <Sun className="w-4 h-4 mx-auto text-[#d97706]" />
            <div className="text-lg font-extrabold text-[#92400e] mt-1">
              {counts["1"] ?? 0}
            </div>
            <div className="text-[10px] font-bold uppercase text-[#92400e]">Pagi</div>
          </div>
          <div className="rounded-2xl bg-[#fff7ed] border border-[#fed7aa] p-2.5 text-center">
            <Sunset className="w-4 h-4 mx-auto text-[#ea580c]" />
            <div className="text-lg font-extrabold text-[#9a3412] mt-1">
              {counts["2"] ?? 0}
            </div>
            <div className="text-[10px] font-bold uppercase text-[#9a3412]">Sore</div>
          </div>
          <div className="rounded-2xl bg-[#eef2ff] border border-[#c7d2fe] p-2.5 text-center">
            <Moon className="w-4 h-4 mx-auto text-[#4338ca]" />
            <div className="text-lg font-extrabold text-[#3730a3] mt-1">
              {counts["3"] ?? 0}
            </div>
            <div className="text-[10px] font-bold uppercase text-[#3730a3]">Malam</div>
          </div>
          <div className="rounded-2xl bg-slate-100 border border-slate-200 p-2.5 text-center">
            <Calendar className="w-4 h-4 mx-auto text-slate-600" />
            <div className="text-lg font-extrabold text-slate-700 mt-1">
              {counts.L ?? 0}
            </div>
            <div className="text-[10px] font-bold uppercase text-slate-600">Libur</div>
          </div>
        </div>

        {/* Schedule & Attendance History List */}
        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-24 rounded-2xl bg-slate-200" />
            <div className="h-24 rounded-2xl bg-slate-200" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center text-sm text-[#444653]">
            Tidak ada jadwal pada bulan atau filter yang dipilih.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => {
              const att = attByDateShift.get(`${item.date}:${item.shiftCode}`);
              const apel = apelByDate.get(item.date);
              const meta = SHIFT_LABEL[item.shiftCode] ?? SHIFT_LABEL.L;
              const isToday = item.date === todayWib;
              const expanded = expandedId === item.id;

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl bg-white border p-4 space-y-2.5 ${
                    isToday ? "border-[#0058be] ring-2 ring-[#0058be]/15" : "border-slate-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {isToday && (
                          <span className="px-2 py-0.5 rounded-md bg-[#eaedff] text-[#00288e] text-[10px] font-extrabold uppercase">
                            Hari Ini
                          </span>
                        )}
                        <span className="font-mono-data text-xs font-bold text-[#131b2e]">
                          {item.date}
                        </span>
                      </div>
                      <div className="text-sm font-extrabold text-[#131b2e] mt-1">
                        {meta.name}
                      </div>
                      <div className="text-xs text-[#444653] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{meta.hours}</span>
                        {item.post?.name && <span>• {item.post.name}</span>}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      {att ? (
                        <StatusBadge code={att.status} />
                      ) : item.shiftCode === "L" ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                          Libur
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#f2f3ff] text-[#00288e] text-[11px] font-bold">
                          Terjadwal
                        </span>
                      )}
                      {apel && <StatusBadge code="H" customLabel="Apel ✓" />}
                    </div>
                  </div>

                  {att && (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <div className="flex items-center justify-between text-xs text-[#444653]">
                        <span>
                          Masuk: <strong>{fmtTime(att.checkInAt)}</strong> • Pulang:{" "}
                          <strong>{fmtTime(att.checkOutAt)}</strong>
                        </span>
                        {(att.checkInPhoto || att.checkInLat) && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(expanded ? null : item.id)
                            }
                            className="inline-flex items-center gap-1 text-[#0058be] font-bold cursor-pointer"
                          >
                            <span>Detail</span>
                            {expanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      {expanded && (
                        <div className="rounded-xl bg-[#f8fafc] border border-slate-200 p-3 space-y-2 text-xs">
                          {att.checkInLat && att.checkInLng && (
                            <div className="flex items-center gap-1.5 text-[#065f46] font-mono-data">
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {att.checkInLat.toFixed(5)},{" "}
                                {att.checkInLng.toFixed(5)} (Jarak{" "}
                                {att.checkInDistanceM ?? 0}m)
                              </span>
                            </div>
                          )}
                          {att.note && (
                            <div className="text-[#444653] italic">
                              Catatan: {att.note}
                            </div>
                          )}
                          {att.checkInPhoto && (
                            <div className="flex items-center gap-3">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={`/api/files/${att.checkInPhoto}`}
                                alt="Swafoto masuk"
                                className="w-20 h-20 rounded-xl object-cover border border-slate-200"
                              />
                              {att.checkOutPhoto && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={`/api/files/${att.checkOutPhoto}`}
                                  alt="Swafoto pulang"
                                  className="w-20 h-20 rounded-xl object-cover border border-slate-200"
                                />
                              )}
                              <div className="text-[11px] text-[#444653] flex items-center gap-1">
                                <Camera className="w-3.5 h-3.5" />
                                Bukti Swafoto Terverifikasi
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="rounded-2xl bg-[#f2f3ff] border border-[#dce1ff] p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-extrabold text-[#131b2e]">
              Berhalangan Hadir / Dinas Luar?
            </div>
            <div className="text-xs text-[#444653]">
              Ajukan izin, sakit, cuti, atau dinas luar sebelum shift dimulai.
            </div>
          </div>
          <Link
            href="/pengajuan"
            className="shrink-0 px-4 py-2.5 rounded-full bg-[#00288e] text-white text-xs font-bold"
          >
            Ajukan
          </Link>
        </div>
      </div>
    </MobileShell>
  );
}
