"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, MapPin, X } from "lucide-react";
import { AdminShell } from "@/components/shell/AdminShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getWibParts } from "@/lib/wib";

interface AttendanceRecord {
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
  note: string;
  user: {
    name: string;
    employeeId: string;
    unitOrRegu: string;
    post: { name: string } | null;
  };
}

function fmtWib(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(
    d.getUTCMinutes()
  ).padStart(2, "0")} WIB`;
}

export default function AdminAbsensiPage() {
  const router = useRouter();
  const [date, setDate] = useState(() => getWibParts().dateStr);
  const [typeFilter, setTypeFilter] = useState("all");
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AttendanceRecord | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("date", date);
    if (typeFilter) params.set("type", typeFilter);
    fetch(`/api/admin/attendance?${params.toString()}`)
      .then(async (r) => {
        if (r.status === 401) {
          router.replace("/login");
          return null;
        }
        if (r.status === 403) {
          router.replace("/");
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (!d) return;
        setRecords(d.records || []);
      });
  }, [date, typeFilter, router]);

  const q = search.trim().toLowerCase();
  const filtered = records.filter(
    (r) =>
      !q ||
      r.user.name.toLowerCase().includes(q) ||
      r.user.employeeId.toLowerCase().includes(q)
  );

  return (
    <AdminShell searchQuery={search} onSearchChange={setSearch}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#131b2e]">
              Absensi Harian & Log Apel
            </h1>
            <p className="text-xs text-[#444653]">
              Verifikasi waktu masuk/pulang, foto swafoto, dan titik koordinat GPS
              personil.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              <option value="all">Semua Jenis</option>
              <option value="harian">Presensi Harian</option>
              <option value="apel">Presensi Apel</option>
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f8fafc] border-b border-slate-200 text-[#444653] uppercase text-[11px]">
                <th className="px-4 py-3 font-bold">Pegawai</th>
                <th className="px-4 py-3 font-bold">Jenis / Shift</th>
                <th className="px-4 py-3 font-bold">Jam Masuk</th>
                <th className="px-4 py-3 font-bold">Jam Pulang</th>
                <th className="px-4 py-3 font-bold">Jarak GPS</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold text-right">Bukti</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#444653]">
                    Tidak ada catatan presensi pada tanggal ini.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#131b2e]">{r.user.name}</div>
                      <div className="font-mono-data text-[11px] text-[#444653]">
                        {r.user.employeeId} • {r.user.post?.name ?? r.user.unitOrRegu}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-[#00288e]">
                        {r.attendanceType === "apel" ? "Apel Pagi" : "Harian"}
                      </span>{" "}
                      • Shift {r.shiftCode}
                    </td>
                    <td className="px-4 py-3 font-mono-data">{fmtWib(r.checkInAt)}</td>
                    <td className="px-4 py-3 font-mono-data">
                      {fmtWib(r.checkOutAt)}
                    </td>
                    <td className="px-4 py-3 font-mono-data">
                      {r.checkInDistanceM != null ? `${r.checkInDistanceM} m` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge code={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(r)}
                        className="px-3 py-1.5 rounded-lg bg-[#eaedff] text-[#00288e] font-bold hover:bg-[#dde1ff] cursor-pointer"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base text-[#131b2e]">
                  Detail Presensi: {selected.user.name}
                </h3>
                <div className="text-xs text-[#444653]">
                  {selected.date} • Shift {selected.shiftCode} ({selected.attendanceType})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#f8fafc] border border-slate-200 p-3 space-y-2">
                <div className="text-xs font-bold text-[#131b2e] flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5 text-[#0058be]" />
                  Swafoto Masuk ({fmtWib(selected.checkInAt)})
                </div>
                {selected.checkInPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/files/${selected.checkInPhoto}`}
                    alt="Foto masuk"
                    className="w-full aspect-square rounded-xl object-cover"
                  />
                ) : (
                  <div className="aspect-square rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                    Tidak ada foto
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#f8fafc] border border-slate-200 p-3 space-y-2">
                <div className="text-xs font-bold text-[#131b2e] flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5 text-[#047857]" />
                  Swafoto Pulang ({fmtWib(selected.checkOutAt)})
                </div>
                {selected.checkOutPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/files/${selected.checkOutPhoto}`}
                    alt="Foto pulang"
                    className="w-full aspect-square rounded-xl object-cover"
                  />
                ) : (
                  <div className="aspect-square rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                    Belum / tanpa foto
                  </div>
                )}
              </div>
            </div>

            {selected.checkInLat != null && selected.checkInLng != null && (
              <div className="rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] px-3.5 py-2.5 text-xs text-[#065f46] flex items-center gap-2 font-mono-data">
                <MapPin className="w-4 h-4 shrink-0" />
                <span>
                  {selected.checkInLat.toFixed(6)}, {selected.checkInLng.toFixed(6)} •
                  Jarak {selected.checkInDistanceM ?? 0} m
                </span>
              </div>
            )}

            {selected.note && (
              <div className="text-xs text-[#444653] bg-slate-50 rounded-xl p-3 border border-slate-200">
                <strong>Catatan:</strong> {selected.note}
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
