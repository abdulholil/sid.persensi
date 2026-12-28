"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, FileText, X } from "lucide-react";
import { AdminShell } from "@/components/shell/AdminShell";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface AdminLeaveItem {
  id: string;
  date: string;
  shiftCode: string;
  type: string;
  reason: string;
  attachmentUrl: string | null;
  status: string;
  adminNote: string;
  user: {
    name: string;
    employeeId: string;
    post: { name: string } | null;
  };
  replacementUser: { name: string; unitOrRegu: string } | null;
  reviewedBy: { name: string } | null;
}

export default function AdminPengajuanPage() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState("all");
  const [requests, setRequests] = useState<AdminLeaveItem[]>([]);
  const [counts, setCounts] = useState({
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    covered: 0,
  });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const loadData = useCallback(async () => {
    const res = await fetch(`/api/admin/leave?status=${statusFilter}`);
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    if (res.status === 403) {
      router.replace("/");
      return;
    }
    const d = await res.json();
    setRequests(d.requests || []);
    setCounts(d.counts || { all: 0, pending: 0, approved: 0, rejected: 0, covered: 0 });
  }, [router, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAction = async (id: string, decision: "approved" | "rejected") => {
    setBusyId(id);
    await fetch(`/api/admin/leave/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        decision,
        adminNote: notes[id] || "",
      }),
    });
    setBusyId(null);
    await loadData();
  };

  const q = search.trim().toLowerCase();
  const visible = requests.filter(
    (r) =>
      !q ||
      r.user.name.toLowerCase().includes(q) ||
      r.reason.toLowerCase().includes(q)
  );
  const pendingList = visible.filter((r) => r.status === "pending");
  const doneList = visible.filter((r) => r.status !== "pending");

  return (
    <AdminShell searchQuery={search} onSearchChange={setSearch}>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-[#131b2e]">
            Manajemen Pengajuan Izin, Sakit, Cuti & Dinas Luar
          </h1>
          <p className="text-xs text-[#444653]">
            Tinjau bukti dokumen dan tetapkan status kehadiran resmi pegawai.
          </p>
        </div>

        {/* 4 KPI cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#fffbeb] border border-[#fde68a] p-4">
            <div className="text-[11px] font-bold uppercase text-[#92400e]">
              Menunggu Tindakan
            </div>
            <div className="text-2xl font-extrabold text-[#92400e] mt-1">
              {counts.pending}
            </div>
          </div>
          <div className="rounded-2xl bg-[#ecfdf5] border border-[#a7f3d0] p-4">
            <div className="text-[11px] font-bold uppercase text-[#065f46]">
              Disetujui
            </div>
            <div className="text-2xl font-extrabold text-[#065f46] mt-1">
              {counts.approved}
            </div>
          </div>
          <div className="rounded-2xl bg-[#fef2f2] border border-[#fecaca] p-4">
            <div className="text-[11px] font-bold uppercase text-[#991b1b]">
              Ditolak / Alpa (A)
            </div>
            <div className="text-2xl font-extrabold text-[#991b1b] mt-1">
              {counts.rejected}
            </div>
          </div>
          <div className="rounded-2xl bg-[#eaedff] border border-[#c7d2fe] p-4">
            <div className="text-[11px] font-bold uppercase text-[#00288e]">
              Pengganti Terisi
            </div>
            <div className="text-2xl font-extrabold text-[#00288e] mt-1">
              {counts.covered}
            </div>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: `Semua (${counts.all})` },
            { id: "pending", label: `Menunggu (${counts.pending})` },
            { id: "approved", label: `Disetujui (${counts.approved})` },
            { id: "rejected", label: `Ditolak (${counts.rejected})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[#00288e] text-white"
                  : "bg-white border border-slate-200 text-[#444653]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Pending Action Cards */}
        {pendingList.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-extrabold text-[#131b2e]">
              Memerlukan Keputusan Segera ({pendingList.length})
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {pendingList.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-base font-extrabold text-[#131b2e]">
                        {r.user.name}
                      </div>
                      <div className="text-xs text-[#444653]">
                        ID: {r.user.employeeId} • {r.user.post?.name ?? "Umum"}
                      </div>
                    </div>
                    <StatusBadge code={r.type} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#f8fafc] p-3 text-xs">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-[#444653]">
                        Tanggal & Shift
                      </div>
                      <div className="font-bold text-[#131b2e]">
                        {r.date} • Shift {r.shiftCode}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-[#444653]">
                        Pengganti Diajukan
                      </div>
                      <div className="font-bold text-[#0058be]">
                        {r.replacementUser?.name ?? "Tidak ada"}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#131b2e] italic bg-[#faf8ff] rounded-xl p-3 border border-slate-100">
                    “{r.reason}”
                  </p>

                  {r.attachmentUrl && (
                    <a
                      href={`/api/files/${r.attachmentUrl}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00288e] hover:underline"
                    >
                      <FileText className="w-4 h-4" />
                      Buka Lampiran Bukti Dokumen
                    </a>
                  )}

                  <input
                    type="text"
                    value={notes[r.id] || ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    placeholder="Catatan keputusan admin (opsional)..."
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs"
                  />

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleAction(r.id, "rejected")}
                      className="h-10 rounded-xl bg-[#fee2e2] hover:bg-[#fecaca] text-[#991b1b] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      Tolak (Status A)
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleAction(r.id, "approved")}
                      className="h-10 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      Setujui (Status {r.type})
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* History Table */}
        <section className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-200 font-extrabold text-sm text-[#131b2e]">
            Riwayat Pengajuan Selesai Diproses
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f8fafc] border-b border-slate-200 text-[#444653] uppercase text-[11px]">
                <th className="px-4 py-3 font-bold">Pegawai</th>
                <th className="px-4 py-3 font-bold">Jenis & Tanggal</th>
                <th className="px-4 py-3 font-bold">Keterangan & Bukti</th>
                <th className="px-4 py-3 font-bold">Verifikator</th>
                <th className="px-4 py-3 font-bold">Keputusan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {doneList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[#444653]">
                    Belum ada riwayat selesai diproses.
                  </td>
                </tr>
              ) : (
                doneList.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#131b2e]">{r.user.name}</div>
                      <div className="font-mono-data text-[11px] text-[#444653]">
                        {r.user.employeeId}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge code={r.type} />
                      <div className="font-mono-data text-[11px] text-[#444653] mt-1">
                        {r.date} • Shift {r.shiftCode}
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="text-[#131b2e]">{r.reason}</p>
                      {r.attachmentUrl && (
                        <a
                          href={`/api/files/${r.attachmentUrl}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0058be] font-bold hover:underline"
                        >
                          Lampiran ↗
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#444653]">
                      <div>{r.reviewedBy?.name ?? "Pengelola"}</div>
                      {r.adminNote && (
                        <div className="italic text-[11px]">{r.adminNote}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge code={r.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </div>
    </AdminShell>
  );
}
