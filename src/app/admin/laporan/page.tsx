"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, MapPin, Save } from "lucide-react";
import { AdminShell } from "@/components/shell/AdminShell";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface AdminReport {
  id: string;
  date: string;
  shiftCode: string;
  level: string;
  category: string;
  locationName: string;
  description: string;
  photos: string[];
  lat: number | null;
  lng: number | null;
  adminNote: string;
  reviewedAt: string | null;
  user: { name: string; employeeId: string; unitOrRegu: string };
}

export default function AdminLaporanPage() {
  const router = useRouter();
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [employees, setEmployees] = useState<Array<{ id: string; name: string }>>([]);
  const [dateFilter, setDateFilter] = useState("");
  const [userFilter, setUserFilter] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [savedId, setSavedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const loadReports = useCallback(async () => {
    const params = new URLSearchParams();
    if (dateFilter) params.set("date", dateFilter);
    if (userFilter) params.set("userId", userFilter);
    if (levelFilter) params.set("level", levelFilter);

    const res = await fetch(`/api/admin/reports?${params.toString()}`);
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    if (res.status === 403) {
      router.replace("/");
      return;
    }
    const d = await res.json();
    setReports(d.reports || []);
    setEmployees(d.employees || []);
    const map: Record<string, string> = {};
    for (const r of (d.reports || []) as AdminReport[]) {
      map[r.id] = r.adminNote || "";
    }
    setNotes(map);
  }, [dateFilter, levelFilter, router, userFilter]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleSaveNote = async (id: string) => {
    const res = await fetch(`/api/admin/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminNote: notes[id] || "" }),
    });
    if (res.ok) {
      setSavedId(id);
      setTimeout(() => setSavedId(null), 2000);
      await loadReports();
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = reports.filter(
    (r) =>
      !q ||
      r.description.toLowerCase().includes(q) ||
      r.user.name.toLowerCase().includes(q) ||
      r.locationName.toLowerCase().includes(q)
  );

  return (
    <AdminShell searchQuery={search} onSearchChange={setSearch}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#131b2e]">
              Jurnal Laporan Tugas & Patroli
            </h1>
            <p className="text-xs text-[#444653]">
              Tinjau laporan lapangan pegawai dan berikan catatan tindak lanjut resmi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            />
            <select
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              <option value="">Semua Pegawai</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              <option value="">Semua Tingkat</option>
              <option value="penting">Penting / Darurat</option>
              <option value="biasa">Biasa / Rutin</option>
            </select>
          </div>
        </div>

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-[#444653]">
              Tidak ada laporan sesuai filter yang dipilih.
            </div>
          ) : (
            filtered.map((r) => (
              <div
                key={r.id}
                className={`rounded-2xl border p-5 space-y-3 ${
                  r.level === "penting"
                    ? "bg-[#fff8f8] border-[#fecaca]"
                    : "bg-white border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusBadge code={r.level} />
                      <span className="text-sm font-extrabold text-[#131b2e]">
                        {r.category}
                      </span>
                      <span className="text-xs text-[#444653]">
                        • {r.date} (Shift {r.shiftCode})
                      </span>
                    </div>
                    <div className="text-xs text-[#444653]">
                      Pelapor: <strong className="text-[#131b2e]">{r.user.name}</strong> (
                      {r.user.employeeId}) • Lokasi: <strong>{r.locationName}</strong>
                    </div>
                  </div>

                  {r.level === "penting" && !r.reviewedAt && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#fee2e2] text-[#991b1b] text-[11px] font-bold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Perlu Tindak Lanjut
                    </span>
                  )}
                </div>

                <p className="text-sm text-[#131b2e]">{r.description}</p>

                {r.photos.length > 0 && (
                  <div className="flex flex-wrap gap-2.5">
                    {r.photos.map((p, idx) => (
                      <a
                        key={idx}
                        href={`/api/files/${p}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/files/${p}`}
                          alt="Dokumentasi laporan"
                          className="w-24 h-24 rounded-xl object-cover border border-slate-200 hover:opacity-90"
                        />
                      </a>
                    ))}
                  </div>
                )}

                {r.lat != null && r.lng != null && (
                  <div className="text-[11px] font-mono-data text-[#065f46] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>
                      Koordinat: {r.lat.toFixed(5)}, {r.lng.toFixed(5)}
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200/80 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={notes[r.id] || ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    placeholder="Tulis catatan atau disposisi pengelola..."
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveNote(r.id)}
                    className="h-10 px-4 rounded-xl bg-[#00288e] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {savedId === r.id ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-[#6ffbbe]" />
                        <span>Tersimpan</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>Simpan Catatan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AdminShell>
  );
}
