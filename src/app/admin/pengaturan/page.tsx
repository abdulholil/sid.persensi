"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Crosshair,
  ExternalLink,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { AdminShell } from "@/components/shell/AdminShell";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { compressFileToDataUrl } from "@/lib/client-image";

interface InstitutionForm {
  name: string;
  parentAgency: string;
  departmentName: string;
  npsnOrCode: string;
  address: string;
  phone: string;
  email: string;
  logoUrl: string | null;
  logoBase64?: string;
  headName: string;
  headNip: string;
  managerName: string;
  managerNip: string;
  signatureCity: string;
  centerLat: number;
  centerLng: number;
  radiusMeters: number;
  lateToleranceMinutes: number;
  requireSelfie: boolean;
  requireGps: boolean;
  blockMockGps: boolean;
  workMode: string;
}

interface PostForm {
  id?: string;
  name: string;
  description: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  isActive: boolean;
}

interface DriveStatusPayload {
  configured: boolean;
  autoSync: boolean;
  folderName: string;
  rootFolderUrl?: string;
  connectionError?: string;
  account?: { displayName?: string; emailAddress?: string } | null;
  state: {
    lastSyncAt: string | null;
    lastRestoreAt: string | null;
    lastError: string | null;
    rootFolderUrl: string | null;
    lastUploadedFiles: number;
    lastSkippedFiles: number;
  };
  localStats: {
    users: number;
    schedules: number;
    attendances: number;
    leaves: number;
    reports: number;
    uploadFiles: number;
  };
  remoteBackups: Array<{
    id: string;
    name: string;
    size?: string;
    modifiedTime?: string;
  }>;
}

export default function AdminPengaturanPage() {
  const router = useRouter();
  const [inst, setInst] = useState<InstitutionForm | null>(null);
  const [posts, setPosts] = useState<PostForm[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [driveStatus, setDriveStatus] = useState<DriveStatusPayload | null>(null);
  const [driveBusy, setDriveBusy] = useState<string | null>(null);
  const [driveMsg, setDriveMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const loadDriveStatus = async () => {
    try {
      const res = await fetch("/api/admin/gdrive");
      if (res.ok) {
        setDriveStatus(await res.json());
      }
    } catch {
      // Abaikan jika gagal memuat status awal
    }
  };

  useEffect(() => {
    fetch("/api/admin/settings")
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
        setInst(d.institution);
        setPosts(d.posts || []);
      });
    loadDriveStatus();
  }, [router]);

  const handleDriveAction = async (action: "test" | "migrate" | "restore") => {
    if (
      action === "restore" &&
      !window.confirm(
        "Pulihkan database SQLite & file upload dari Google Drive? Data lokal yang lebih baru dapat tertimpa."
      )
    ) {
      return;
    }
    setDriveBusy(action);
    setDriveMsg(null);
    try {
      const res = await fetch("/api/admin/gdrive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const d = await res.json();
      if (!res.ok) {
        setDriveMsg({ type: "err", text: d.error || "Operasi Google Drive gagal." });
      } else if (action === "test") {
        setDriveMsg({
          type: "ok",
          text: `Terhubung ke Google Drive (${d.account?.emailAddress || d.folderName}).`,
        });
      } else if (action === "migrate") {
        setDriveMsg({
          type: "ok",
          text: `Migrasi berhasil! DB (${Math.round((d.dbSizeBytes || 0) / 1024)} KB) & ${d.uploadsUploaded} file baru diunggah (${d.uploadsSkipped} dilewati).`,
        });
      } else if (action === "restore") {
        setDriveMsg({
          type: "ok",
          text: `Restore selesai! DB ${d.dbRestored ? "dipulihkan" : "tidak ditemukan"}, ${d.uploadsRestored} file upload dipulihkan.`,
        });
      }
      await loadDriveStatus();
    } catch {
      setDriveMsg({
        type: "err",
        text: "Gagal terhubung ke endpoint Google Drive.",
      });
    } finally {
      setDriveBusy(null);
    }
  };

  const handleUseMyGps = () => {
    if (!("geolocation" in navigator) || !inst) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setInst({
          ...inst,
          centerLat: Number(pos.coords.latitude.toFixed(6)),
          centerLng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => alert("Gagal mendapatkan lokasi GPS perangkat.")
    );
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !inst) return;
    const base64 = await compressFileToDataUrl(file, 512, 0.85);
    setInst({ ...inst, logoBase64: base64 });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inst) return;
    setSaving(true);
    setSaved(false);
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ institution: inst, posts }),
    });
    setSaving(false);
    if (res.ok) {
      const d = await res.json();
      setInst(d.institution);
      setPosts(d.posts || []);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
  };

  const addNewPost = () => {
    if (!inst) return;
    setPosts((prev) => [
      ...prev,
      {
        name: `Pos ${prev.length + 1} — Lokasi Baru`,
        description: "Titik pemantauan baru",
        lat: inst.centerLat,
        lng: inst.centerLng,
        radiusMeters: inst.radiusMeters,
        isActive: true,
      },
    ]);
  };

  return (
    <AdminShell
      institutionName={inst?.name}
      radiusMeters={inst?.radiusMeters}
    >
      {!inst ? (
        <div className="h-64 rounded-3xl bg-slate-200 animate-pulse" />
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-[#131b2e]">
                Pengaturan Identitas Instansi & Geofence
              </h1>
              <p className="text-xs text-[#444653]">
                Konfigurasi kop surat PDF resmi, pejabat penandatangan, koordinat
                radius GPS, dan aturan keamanan presensi.
              </p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="h-11 px-5 rounded-xl bg-[#00288e] hover:bg-[#1e40af] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Menyimpan..." : "Simpan Semua Pengaturan"}</span>
            </button>
          </div>

          {saved && (
            <div className="rounded-xl bg-[#d1fae5] border border-[#a7f3d0] text-[#065f46] px-4 py-3 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Pengaturan instansi dan geofence berhasil disimpan.</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Institution Kop */}
            <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-[#131b2e]">
                1. Identitas & Kop Surat Resmi
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#444653]">
                    Instansi Induk / Provinsi
                  </label>
                  <input
                    value={inst.parentAgency}
                    onChange={(e) =>
                      setInst({ ...inst, parentAgency: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#444653]">
                    Dinas / OPD
                  </label>
                  <input
                    value={inst.departmentName}
                    onChange={(e) =>
                      setInst({ ...inst, departmentName: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#444653]">
                    Nama Sekolah / Unit Kerja
                  </label>
                  <input
                    value={inst.name}
                    onChange={(e) => setInst({ ...inst, name: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#444653]">
                    NPSN / Kode Unit
                  </label>
                  <input
                    value={inst.npsnOrCode}
                    onChange={(e) =>
                      setInst({ ...inst, npsnOrCode: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#444653]">
                  Alamat Lengkap
                </label>
                <input
                  value={inst.address}
                  onChange={(e) => setInst({ ...inst, address: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#444653]">
                    Telepon
                  </label>
                  <input
                    value={inst.phone}
                    onChange={(e) => setInst({ ...inst, phone: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#444653]">
                    Email Resmi
                  </label>
                  <input
                    value={inst.email}
                    onChange={(e) => setInst({ ...inst, email: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00288e] pt-2">
                Penandatangan Dokumen PDF
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#444653]">
                    Nama Kepala Sekolah / Instansi
                  </label>
                  <input
                    value={inst.headName}
                    onChange={(e) => setInst({ ...inst, headName: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#444653]">
                    NIP Kepala Sekolah / Instansi
                  </label>
                  <input
                    value={inst.headNip}
                    onChange={(e) => setInst({ ...inst, headNip: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#444653]">
                    Nama Pengelola
                  </label>
                  <input
                    value={inst.managerName}
                    onChange={(e) =>
                      setInst({ ...inst, managerName: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#444653]">
                    NIP Pengelola
                  </label>
                  <input
                    value={inst.managerNip}
                    onChange={(e) =>
                      setInst({ ...inst, managerNip: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-bold text-[#444653]">
                    Kota Tanda Tangan
                  </label>
                  <input
                    value={inst.signatureCity}
                    onChange={(e) =>
                      setInst({ ...inst, signatureCity: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Logo & Security Rules */}
            <div className="space-y-5">
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3 text-center">
                <h2 className="text-sm font-extrabold text-[#131b2e] text-left">
                  Logo Kop Surat
                </h2>
                <div className="w-24 h-24 mx-auto rounded-2xl bg-[#f8fafc] border border-slate-200 flex items-center justify-center overflow-hidden p-2">
                  {inst.logoBase64 || inst.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={inst.logoBase64 || `/api/files/${inst.logoUrl}`}
                      alt="Logo kop"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <BrandLogo className="w-16 h-16" />
                  )}
                </div>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-[#131b2e] hover:bg-slate-50 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Logo (PNG/JPG)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <h2 className="text-sm font-extrabold text-[#131b2e] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#00288e]" />
                  Parameter Keamanan
                </h2>

                <label className="flex items-center justify-between text-xs font-semibold">
                  <span>Wajib Swafoto Kamera</span>
                  <input
                    type="checkbox"
                    checked={inst.requireSelfie}
                    onChange={(e) =>
                      setInst({ ...inst, requireSelfie: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#00288e]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs font-semibold">
                  <span>Wajib Validasi Radius GPS</span>
                  <input
                    type="checkbox"
                    checked={inst.requireGps}
                    onChange={(e) =>
                      setInst({ ...inst, requireGps: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#00288e]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs font-semibold">
                  <span>Tolak Indikasi GPS Palsu</span>
                  <input
                    type="checkbox"
                    checked={inst.blockMockGps}
                    onChange={(e) =>
                      setInst({ ...inst, blockMockGps: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#00288e]"
                  />
                </label>
                <div className="space-y-1 pt-2 border-t border-slate-100">
                  <label className="text-xs font-bold text-[#444653]">
                    Toleransi Keterlambatan (Menit)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={inst.lateToleranceMinutes}
                    onChange={(e) =>
                      setInst({
                        ...inst,
                        lateToleranceMinutes: Number(e.target.value),
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Geofence & Sub-Pos */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#131b2e]">
                  2. Pusat Geofence & Pos Penugasan
                </h2>
                <p className="text-xs text-[#444653]">
                  Titik koordinat acuan untuk validasi jarak GPS saat presensi.
                </p>
              </div>
              <button
                type="button"
                onClick={handleUseMyGps}
                className="h-9 px-3.5 rounded-xl bg-[#eaedff] text-[#00288e] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
                Gunakan Lokasi Saya Sekarang
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#444653]">
                  Latitude Pusat
                </label>
                <input
                  type="number"
                  step="0.000001"
                  value={inst.centerLat}
                  onChange={(e) =>
                    setInst({ ...inst, centerLat: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono-data text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#444653]">
                  Longitude Pusat
                </label>
                <input
                  type="number"
                  step="0.000001"
                  value={inst.centerLng}
                  onChange={(e) =>
                    setInst({ ...inst, centerLng: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono-data text-sm"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-[#444653]">
                  <span>Batas Radius GPS</span>
                  <span className="text-[#00288e]">{inst.radiusMeters} Meter</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={500}
                  step={5}
                  value={inst.radiusMeters}
                  onChange={(e) =>
                    setInst({ ...inst, radiusMeters: Number(e.target.value) })
                  }
                  className="w-full accent-[#00288e] mt-2"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#131b2e]">
                  Daftar Pos / Area Penugasan ({posts.length})
                </span>
                <button
                  type="button"
                  onClick={addNewPost}
                  className="text-xs font-bold text-[#0058be] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Pos
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {posts.map((p, idx) => (
                  <div
                    key={p.id ?? idx}
                    className="rounded-xl bg-[#f8fafc] border border-slate-200 p-3 space-y-2 text-xs"
                  >
                    <input
                      value={p.name}
                      onChange={(e) => {
                        const next = [...posts];
                        next[idx] = { ...p, name: e.target.value };
                        setPosts(next);
                      }}
                      className="w-full h-8 px-2 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                    <input
                      value={p.description}
                      onChange={(e) => {
                        const next = [...posts];
                        next[idx] = { ...p, description: e.target.value };
                        setPosts(next);
                      }}
                      className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white"
                    />
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="number"
                        step="0.000001"
                        value={p.lat}
                        onChange={(e) => {
                          const next = [...posts];
                          next[idx] = { ...p, lat: Number(e.target.value) };
                          setPosts(next);
                        }}
                        className="h-8 px-1.5 rounded-lg border border-slate-300 font-mono-data text-[11px] bg-white"
                      />
                      <input
                        type="number"
                        step="0.000001"
                        value={p.lng}
                        onChange={(e) => {
                          const next = [...posts];
                          next[idx] = { ...p, lng: Number(e.target.value) };
                          setPosts(next);
                        }}
                        className="h-8 px-1.5 rounded-lg border border-slate-300 font-mono-data text-[11px] bg-white"
                      />
                      <input
                        type="number"
                        min={15}
                        value={p.radiusMeters}
                        onChange={(e) => {
                          const next = [...posts];
                          next[idx] = {
                            ...p,
                            radiusMeters: Number(e.target.value),
                          };
                          setPosts(next);
                        }}
                        className="h-8 px-1.5 rounded-lg border border-slate-300 font-mono-data text-[11px] bg-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Google Drive Database Migration & Sync */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#131b2e] flex items-center gap-2">
                  <Cloud className="w-4 h-4 text-[#0058be]" />
                  3. Migrasi & Sinkronisasi Database Google Drive (OAuth2)
                </h2>
                <p className="text-xs text-[#444653]">
                  Simpan snapshot SQLite, ekspor JSON 7 tabel, serta seluruh foto
                  swafoto, surat izin, dan laporan ke Google Drive pribadi/instansi.
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                  driveStatus?.configured
                    ? driveStatus.connectionError
                      ? "bg-[#fee2e2] text-[#991b1b]"
                      : "bg-[#d1fae5] text-[#065f46]"
                    : "bg-[#fef3c7] text-[#92400e]"
                }`}
              >
                {!driveStatus
                  ? "Memeriksa..."
                  : !driveStatus.configured
                  ? "Belum Dikonfigurasi (.env.local)"
                  : driveStatus.connectionError
                  ? "Koneksi Bermasalah"
                  : `Terhubung (${driveStatus.account?.emailAddress || driveStatus.folderName})`}
              </span>
            </div>

            {driveStatus?.localStats && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
                {[
                  { label: "Pegawai", val: driveStatus.localStats.users },
                  { label: "Jadwal", val: driveStatus.localStats.schedules },
                  { label: "Absensi", val: driveStatus.localStats.attendances },
                  { label: "Izin/Cuti", val: driveStatus.localStats.leaves },
                  { label: "Laporan", val: driveStatus.localStats.reports },
                  { label: "File Upload", val: driveStatus.localStats.uploadFiles },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="rounded-xl bg-[#f8fafc] border border-slate-200 py-2 px-1"
                  >
                    <div className="font-extrabold text-[#131b2e] tabular-nums">
                      {s.val}
                    </div>
                    <div className="text-[10px] text-[#444653]">{s.label}</div>
                  </div>
                ))}
              </div>
            )}

            {driveStatus?.connectionError && (
              <div className="rounded-xl bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] px-4 py-2.5 text-xs font-medium">
                {driveStatus.connectionError}
              </div>
            )}

            {driveMsg && (
              <div
                className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${
                  driveMsg.type === "ok"
                    ? "bg-[#d1fae5] border border-[#a7f3d0] text-[#065f46]"
                    : "bg-[#fee2e2] border border-[#fecaca] text-[#991b1b]"
                }`}
              >
                {driveMsg.text}
              </div>
            )}

            {!driveStatus?.configured && (
              <div className="rounded-xl bg-[#f2f3ff] border border-[#dce1ff] p-3.5 text-xs text-[#444653] space-y-1">
                <div className="font-bold text-[#00288e]">
                  Langkah Konfigurasi OAuth2 Google Drive:
                </div>
                <p>
                  Isi variabel{" "}
                  <code className="font-mono-data">GOOGLE_DRIVE_CLIENT_ID</code>,{" "}
                  <code className="font-mono-data">GOOGLE_DRIVE_CLIENT_SECRET</code>,
                  dan{" "}
                  <code className="font-mono-data">GOOGLE_DRIVE_REFRESH_TOKEN</code>{" "}
                  di file <code className="font-mono-data">.env.local</code>, lalu
                  jalankan{" "}
                  <code className="font-mono-data">npm run db:gdrive-auth</code> untuk
                  mendapatkan refresh token otomatis.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={!driveStatus?.configured || driveBusy !== null}
                onClick={() => handleDriveAction("test")}
                className="h-10 px-4 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#131b2e] inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {driveBusy === "test" ? "Menguji..." : "Uji Koneksi"}
                </span>
              </button>

              <button
                type="button"
                disabled={!driveStatus?.configured || driveBusy !== null}
                onClick={() => handleDriveAction("migrate")}
                className="h-10 px-4 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <CloudUpload className="w-4 h-4" />
                <span>
                  {driveBusy === "migrate"
                    ? "Memigrasikan..."
                    : "Migrasi / Sync ke Google Drive"}
                </span>
              </button>

              <button
                type="button"
                disabled={!driveStatus?.configured || driveBusy !== null}
                onClick={() => handleDriveAction("restore")}
                className="h-10 px-4 rounded-xl bg-[#eaedff] hover:bg-[#dde1ff] text-[#00288e] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <CloudDownload className="w-4 h-4" />
                <span>
                  {driveBusy === "restore"
                    ? "Memulihkan..."
                    : "Pulihkan dari Google Drive"}
                </span>
              </button>

              {(driveStatus?.rootFolderUrl || driveStatus?.state?.rootFolderUrl) && (
                <a
                  href={
                    driveStatus.rootFolderUrl ||
                    driveStatus.state.rootFolderUrl ||
                    "#"
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="h-10 px-3 rounded-xl text-xs font-bold text-[#0058be] inline-flex items-center gap-1 hover:underline"
                >
                  <span>Buka Folder Drive</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {driveStatus?.state?.lastSyncAt && (
              <div className="text-[11px] text-[#444653]">
                Sinkronisasi terakhir:{" "}
                <span className="font-mono-data font-semibold">
                  {new Date(driveStatus.state.lastSyncAt).toLocaleString("id-ID")}
                </span>{" "}
                • Auto-sync latar belakang:{" "}
                <strong>{driveStatus.autoSync ? "Aktif" : "Nonaktif"}</strong>
              </div>
            )}
          </div>
        </form>
      )}
    </AdminShell>
  );
}
