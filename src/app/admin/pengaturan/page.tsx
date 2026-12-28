"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Crosshair,
  Plus,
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

export default function AdminPengaturanPage() {
  const router = useRouter();
  const [inst, setInst] = useState<InstitutionForm | null>(null);
  const [posts, setPosts] = useState<PostForm[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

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
  }, [router]);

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
        </form>
      )}
    </AdminShell>
  );
}
