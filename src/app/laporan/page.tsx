"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Lock,
  MapPin,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { MobileShell } from "@/components/shell/MobileShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { compressFileToDataUrl } from "@/lib/client-image";

const CATEGORIES = [
  "Patroli Lingkungan",
  "Tamu & Kunjungan Kedinasan",
  "Gerbang & Parkir",
  "Fasilitas & Sarpras",
];

interface ReportItem {
  id: string;
  date: string;
  shiftCode: string;
  level: string;
  category: string;
  locationName: string;
  description: string;
  photos: string[];
  adminNote: string;
  createdAt: string;
}

export default function LaporanPage() {
  const router = useRouter();
  const [activeShift, setActiveShift] = useState<{
    shiftCode: string;
    isShiftRunning: boolean;
    definition: { shortLabel: string };
  } | null>(null);
  const [posts, setPosts] = useState<Array<{ id: string; name: string }>>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [level, setLevel] = useState<"biasa" | "penting">("biasa");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [locationName, setLocationName] = useState("");
  const [description, setDescription] = useState("");
  const [photosBase64, setPhotosBase64] = useState<string[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadData = async () => {
    const res = await fetch("/api/employee/reports");
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    const d = await res.json();
    setActiveShift(d.activeShift);
    setPosts(d.posts || []);
    if (d.posts?.[0]?.name && !locationName) {
      setLocationName(d.posts[0].name);
    }
    setReports(d.reports || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {}
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePhotoAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const remaining = 3 - photosBase64.length;
    const toProcess = files.slice(0, remaining);
    const compressed = await Promise.all(
      toProcess.map((f) => compressFileToDataUrl(f, 960, 0.78))
    );
    setPhotosBase64((prev) => [...prev, ...compressed].slice(0, 3));
    e.target.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/employee/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level,
          category,
          locationName,
          description,
          photosBase64,
          lat: coords?.lat,
          lng: coords?.lng,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: d.error || "Gagal mengirim laporan." });
        setSubmitting(false);
        return;
      }
      setDescription("");
      setPhotosBase64([]);
      setLevel("biasa");
      setMsg({ type: "ok", text: "Laporan tugas berhasil tercatat ke server." });
      setSubmitting(false);
      await loadData();
    } catch {
      setMsg({ type: "err", text: "Kesalahan jaringan saat mengirim laporan." });
      setSubmitting(false);
    }
  };

  const canCreate = Boolean(activeShift?.isShiftRunning);

  return (
    <MobileShell gpsActive={Boolean(coords)}>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#131b2e]">
            Laporan Tugas Harian
          </h1>
          <p className="text-xs text-[#444653]">
            Dokumentasi patroli, tamu kedinasan, dan kondisi fasilitas saat shift
            berjalan.
          </p>
        </div>

        {/* Status Banner */}
        <div
          className={`rounded-2xl p-3.5 text-white flex items-center justify-between gap-2 ${
            canCreate ? "bg-[#00288e]" : "bg-slate-700"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {canCreate ? (
              <ShieldCheck className="w-5 h-5 text-[#6ffbbe]" />
            ) : (
              <Lock className="w-5 h-5 text-amber-300" />
            )}
            <div>
              <div className="text-xs font-extrabold uppercase">
                {canCreate
                  ? `${activeShift?.definition.shortLabel} • Aktif`
                  : "Di Luar Jam Shift Aktif"}
              </div>
              <div className="text-[11px] text-white/80">
                {canCreate
                  ? "Formulir pelaporan terbuka dengan GPS otomatis"
                  : "Laporan baru hanya dibuka saat shift tugas Anda berjalan"}
              </div>
            </div>
          </div>
        </div>

        {/* Report Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white border border-slate-200 p-4 space-y-4"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#131b2e]">
                Tingkat Kepentingan
              </span>
              <span className="text-[11px] text-[#444653]">Wajib dipilih</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canCreate}
                onClick={() => setLevel("biasa")}
                className={`h-10 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  level === "biasa"
                    ? "bg-[#eaedff] border-[#00288e] text-[#00288e]"
                    : "bg-white border-slate-200 text-[#444653]"
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                Biasa / Rutin
              </button>
              <button
                type="button"
                disabled={!canCreate}
                onClick={() => setLevel("penting")}
                className={`h-10 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  level === "penting"
                    ? "bg-[#fee2e2] border-[#ba1a1a] text-[#991b1b]"
                    : "bg-white border-slate-200 text-[#444653]"
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
                Penting / Darurat
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#131b2e] block">
              Jenis Tugas & Pantauan
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  disabled={!canCreate}
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-bold text-left transition cursor-pointer ${
                    category === cat
                      ? "bg-[#00288e] border-[#00288e] text-white"
                      : "bg-[#f8fafc] border-slate-200 text-[#131b2e]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="locPost" className="text-xs font-bold text-[#131b2e] block">
              Lokasi Penugasan / Pos
            </label>
            <select
              id="locPost"
              disabled={!canCreate}
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm"
            >
              {posts.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
              <option value="Area Lapangan & Sekitar">Area Lapangan & Sekitar</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="desc" className="text-xs font-bold text-[#131b2e]">
                Uraian Kejadian & Situasi
              </label>
              <span className="text-[11px] font-mono-data text-[#444653]">
                {description.length}/300
              </span>
            </div>
            <textarea
              id="desc"
              rows={3}
              maxLength={300}
              required
              disabled={!canCreate}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tuliskan detail temuan patroli, nama tamu dinas, atau kondisi sarana..."
              className="w-full p-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0058be]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#131b2e]">
                Foto Dokumentasi (Maks. 3)
              </span>
              <span className="text-[11px] font-bold text-[#0058be]">
                {photosBase64.length}/3 Terunggah
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {photosBase64.map((src, idx) => (
                <div
                  key={idx}
                  className="relative aspect-square rounded-xl overflow-hidden border border-slate-200"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={`Lampiran ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPhotosBase64((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute top-1 right-1 p-1 rounded-full bg-slate-900/75 text-white cursor-pointer"
                    aria-label="Hapus foto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {photosBase64.length < 3 && (
                <label
                  className={`aspect-square rounded-xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center gap-1 text-xs font-bold text-[#0058be] ${
                    canCreate ? "cursor-pointer hover:bg-[#f2f3ff]" : "opacity-50"
                  }`}
                >
                  <Camera className="w-5 h-5" />
                  <span>+ Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={!canCreate}
                    onChange={handlePhotoAdd}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] px-3 py-2 flex items-center gap-2 text-xs text-[#065f46]">
            <MapPin className="w-4 h-4 shrink-0" />
            <span className="font-mono-data truncate">
              {coords
                ? `GPS Aktif: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
                : "Mengambil titik GPS otomatis..."}
            </span>
          </div>

          {msg && (
            <div
              className={`rounded-xl p-3 text-xs font-semibold flex items-center gap-2 ${
                msg.type === "ok"
                  ? "bg-[#d1fae5] text-[#065f46]"
                  : "bg-[#fee2e2] text-[#991b1b]"
              }`}
            >
              {msg.type === "ok" && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{msg.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!canCreate || submitting}
            className="w-full h-12 rounded-full bg-[#1e40af] hover:bg-[#00288e] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? "Mengirim..." : "KIRIM LAPORAN TUGAS"}</span>
          </button>
        </form>

        {/* Report History */}
        <section className="space-y-2.5">
          <h2 className="text-sm font-extrabold text-[#131b2e]">
            Riwayat Laporan Anda
          </h2>
          {loading ? (
            <div className="h-24 rounded-2xl bg-slate-200 animate-pulse" />
          ) : reports.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-5 text-center text-xs text-[#444653]">
              Belum ada riwayat laporan.
            </div>
          ) : (
            reports.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-[#131b2e]">
                      {r.category}
                    </div>
                    <div className="text-[11px] text-[#444653]">
                      {r.date} • {r.locationName}
                    </div>
                  </div>
                  <StatusBadge code={r.level} />
                </div>
                <p className="text-xs text-[#444653]">{r.description}</p>
                {r.photos.length > 0 && (
                  <div className="flex gap-2 pt-1">
                    {r.photos.map((p, idx) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={idx}
                        src={`/api/files/${p}`}
                        alt="Foto laporan"
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                      />
                    ))}
                  </div>
                )}
                {r.adminNote && (
                  <div className="rounded-xl bg-[#f2f3ff] px-3 py-2 text-xs text-[#00288e]">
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
