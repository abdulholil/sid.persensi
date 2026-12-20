"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  CalendarOff,
  CheckCircle2,
  FileText,
  HeartPulse,
  Lock,
  Plane,
  Send,
  Upload,
} from "lucide-react";
import { MobileShell } from "@/components/shell/MobileShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { compressFileToDataUrl } from "@/lib/client-image";

const LEAVE_TYPES = [
  { code: "S", label: "Sakit (S)", icon: HeartPulse },
  { code: "I", label: "Izin Resmi (I)", icon: CalendarOff },
  { code: "C", label: "Cuti (C)", icon: Plane },
  { code: "DL", label: "Dinas Luar (DL)", icon: Briefcase },
];

interface EligibleShift {
  id: string;
  date: string;
  shiftCode: string;
}

interface Colleague {
  id: string;
  name: string;
  unitOrRegu: string;
}

interface LeaveItem {
  id: string;
  date: string;
  shiftCode: string;
  type: string;
  reason: string;
  attachmentUrl: string | null;
  status: string;
  adminNote: string;
  replacementUser: { name: string } | null;
  reviewedBy: { name: string } | null;
}

export default function PengajuanPage() {
  const router = useRouter();
  const [requests, setRequests] = useState<LeaveItem[]>([]);
  const [eligibleShifts, setEligibleShifts] = useState<EligibleShift[]>([]);
  const [colleagues, setColleagues] = useState<Colleague[]>([]);
  const [loading, setLoading] = useState(true);

  const [type, setType] = useState("S");
  const [selectedShiftKey, setSelectedShiftKey] = useState("");
  const [reason, setReason] = useState("");
  const [replacementUserId, setReplacementUserId] = useState("");
  const [attachmentBase64, setAttachmentBase64] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const loadData = async () => {
    const res = await fetch("/api/employee/leave");
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    const d = await res.json();
    setRequests(d.requests || []);
    setEligibleShifts(d.eligibleShifts || []);
    if (d.eligibleShifts?.[0] && !selectedShiftKey) {
      setSelectedShiftKey(
        `${d.eligibleShifts[0].date}|${d.eligibleShifts[0].shiftCode}`
      );
    }
    setColleagues(d.colleagues || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentName(file.name);
    const dataUrl = await compressFileToDataUrl(file, 1024, 0.8);
    setAttachmentBase64(dataUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const [date, shiftCode] = selectedShiftKey.split("|");
    if (!date || !shiftCode) {
      setFeedback({ type: "err", text: "Pilih tanggal dan shift yang berhalangan." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/employee/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          shiftCode,
          type,
          reason,
          replacementUserId: replacementUserId || null,
          attachmentBase64,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: d.error || "Gagal mengirim pengajuan." });
        setSubmitting(false);
        return;
      }

      setReason("");
      setAttachmentBase64("");
      setAttachmentName("");
      setReplacementUserId("");
      setFeedback({
        type: "ok",
        text: "Pengajuan berhasil dikirim dan tombol presensi shift terkait dikunci sementara.",
      });
      setSubmitting(false);
      await loadData();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
      setSubmitting(false);
    }
  };

  return (
    <MobileShell>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#131b2e]">
            Pengajuan Izin, Sakit, Cuti & DL
          </h1>
          <p className="text-xs text-[#444653]">
            Ajukan ketidakhadiran atau dinas luar untuk shift terjadwal yang belum
            diabsen.
          </p>
        </div>

        <div className="rounded-2xl bg-[#fffbeb] border border-[#fde68a] p-3 text-xs text-[#92400e] flex items-start gap-2">
          <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Setelah pengajuan dikirim, tombol presensi pada shift tersebut{" "}
            <strong>otomatis terkunci</strong> hingga diproses Pengelola.
          </span>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white border border-slate-200 p-4 space-y-4"
        >
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-[#131b2e] block">
              Jenis Pengajuan
            </span>
            <div className="grid grid-cols-2 gap-2">
              {LEAVE_TYPES.map((lt) => {
                const Icon = lt.icon;
                const active = type === lt.code;
                return (
                  <button
                    key={lt.code}
                    type="button"
                    onClick={() => setType(lt.code)}
                    className={`h-11 px-3 rounded-xl border text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                      active
                        ? "bg-[#00288e] border-[#00288e] text-white"
                        : "bg-white border-slate-200 text-[#131b2e]"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{lt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="shiftSelect" className="text-xs font-bold text-[#131b2e] block">
              Tanggal & Shift Terjadwal
            </label>
            <select
              id="shiftSelect"
              value={selectedShiftKey}
              onChange={(e) => setSelectedShiftKey(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm"
            >
              {eligibleShifts.length === 0 && (
                <option value="">Tidak ada jadwal tersedia</option>
              )}
              {eligibleShifts.map((s) => (
                <option key={s.id} value={`${s.date}|${s.shiftCode}`}>
                  {s.date} — Shift {s.shiftCode}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="leaveReason" className="text-xs font-bold text-[#131b2e] block">
              Alasan & Keterangan Rinci *
            </label>
            <textarea
              id="leaveReason"
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Demam tinggi periksa ke faskes, atau surat tugas rapat BKD Provinsi Banten..."
              className="w-full p-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0058be]"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-bold text-[#131b2e] block">
              Bukti SKD / Surat Tugas / Undangan (Opsional)
            </span>
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 p-4 text-center cursor-pointer hover:bg-[#f2f3ff] transition">
              <Upload className="w-5 h-5 text-[#0058be] mb-1" />
              <span className="text-xs font-bold text-[#00288e]">
                {attachmentName || "Pilih Foto SKD / PDF Surat Tugas"}
              </span>
              <span className="text-[11px] text-[#444653]">
                JPG, PNG, atau PDF (Maks 5 MB)
              </span>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={handleFile}
                className="hidden"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="replacement" className="text-xs font-bold text-[#131b2e] block">
              Rekomendasi Pengganti / Tukar Jaga (Opsional)
            </label>
            <select
              id="replacement"
              value={replacementUserId}
              onChange={(e) => setReplacementUserId(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="">— Tanpa pengganti —</option>
              {colleagues.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.unitOrRegu})
                </option>
              ))}
            </select>
          </div>

          {feedback && (
            <div
              className={`rounded-xl p-3 text-xs font-semibold flex items-center gap-2 ${
                feedback.type === "ok"
                  ? "bg-[#d1fae5] text-[#065f46]"
                  : "bg-[#fee2e2] text-[#991b1b]"
              }`}
            >
              {feedback.type === "ok" && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || eligibleShifts.length === 0}
            className="w-full h-12 rounded-full bg-[#00288e] hover:bg-[#1e40af] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? "Mengirim..." : "Kirim Pengajuan"}</span>
          </button>
        </form>

        {/* History */}
        <section className="space-y-2.5">
          <h2 className="text-sm font-extrabold text-[#131b2e]">
            Riwayat Pengajuan Anda
          </h2>
          {loading ? (
            <div className="h-24 rounded-2xl bg-slate-200 animate-pulse" />
          ) : requests.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-5 text-center text-xs text-[#444653]">
              Belum ada pengajuan yang dikirim.
            </div>
          ) : (
            requests.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge code={r.type} />
                      <span className="font-mono-data text-xs font-bold text-[#131b2e]">
                        {r.date} (Shift {r.shiftCode})
                      </span>
                    </div>
                    <p className="text-xs text-[#444653] mt-1.5">{r.reason}</p>
                  </div>
                  <StatusBadge code={r.status} />
                </div>

                {r.replacementUser && (
                  <div className="text-[11px] text-[#0058be] font-semibold">
                    Pengganti diajukan: {r.replacementUser.name}
                  </div>
                )}

                {r.attachmentUrl && (
                  <a
                    href={`/api/files/${r.attachmentUrl}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00288e] hover:underline"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Lihat Dokumen Bukti
                  </a>
                )}

                {r.adminNote && (
                  <div
                    className={`rounded-xl px-3 py-2 text-xs ${
                      r.status === "rejected"
                        ? "bg-[#fee2e2] text-[#991b1b]"
                        : "bg-[#ecfdf5] text-[#065f46]"
                    }`}
                  >
                    <strong>Catatan Pengelola:</strong> {r.adminNote}
                  </div>
                )}
              </div>
            ))
          )}
        </section>
      </div>
    </MobileShell>
  );
}
