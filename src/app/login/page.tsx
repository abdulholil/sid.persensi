"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, LogIn, ShieldCheck, UserCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { PwaInstallBanner } from "@/components/ui/PwaInstallBanner";

export default function LoginPage() {
  const router = useRouter();
  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal masuk.");
        setLoading(false);
        return;
      }

      if (data.mustChangePassword) {
        router.push("/profil/password?wajib=1");
      } else if (data.user.role === "pengelola") {
        router.push("/admin");
      } else {
        router.push("/");
      }
      router.refresh();
    } catch {
      setError("Koneksi bermasalah. Silakan coba lagi.");
      setLoading(false);
    }
  };

  const fillDemo = (id: string, pass: string) => {
    setEmployeeId(id);
    setPassword(pass);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#faf8ff] flex flex-col">
      <PwaInstallBanner />

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-8 space-y-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <BrandLogo className="w-16 h-16" />
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eaedff] text-[#00288e] text-[11px] font-bold uppercase tracking-wider mb-2">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Provinsi Banten • PWA Presensi
                </span>
                <h1 className="text-2xl font-extrabold text-[#131b2e]">
                  SiPresensi Banten
                </h1>
                <p className="text-sm text-[#444653] mt-1">
                  Masuk dengan NIP / ID Pegawai dan kata sandi akun Anda.
                </p>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] px-4 py-3 text-sm font-medium"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="employeeId"
                  className="block text-xs font-bold uppercase tracking-wider text-[#444653]"
                >
                  NIP / ID Pegawai
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="employeeId"
                    type="text"
                    required
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="Contoh: STP-01 atau 199005142019031008"
                    className="w-full h-12 pl-10 pr-4 rounded-xl border-[1.5px] border-[#cbd5e1] bg-white text-sm text-[#131b2e] focus:outline-none focus:border-[#0058be] focus:ring-2 focus:ring-[#0058be]/20"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="block text-xs font-bold uppercase tracking-wider text-[#444653]"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="password"
                    type={showPass ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full h-12 pl-10 pr-11 rounded-xl border-[1.5px] border-[#cbd5e1] bg-white text-sm text-[#131b2e] focus:outline-none focus:border-[#0058be] focus:ring-2 focus:ring-[#0058be]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? "Sembunyikan sandi" : "Lihat sandi"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPass ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-full bg-[#1e40af] hover:bg-[#00288e] text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-md disabled:opacity-60 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{loading ? "Memverifikasi..." : "Masuk ke Aplikasi"}</span>
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#444653] text-center">
                Akun Uji Cepat (Seed Lokal)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo("STP-01", "123456")}
                  className="px-2.5 py-2 rounded-xl bg-[#f2f3ff] hover:bg-[#eaedff] border border-[#dce1ff] text-left cursor-pointer transition"
                >
                  <div className="text-xs font-bold text-[#00288e]">Petugas Shift</div>
                  <div className="font-mono-data text-[10px] text-[#444653]">STP-01</div>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("199005142019031008", "123456")}
                  className="px-2.5 py-2 rounded-xl bg-[#f2f3ff] hover:bg-[#eaedff] border border-[#dce1ff] text-left cursor-pointer transition"
                >
                  <div className="text-xs font-bold text-[#00288e]">ASN Reguler</div>
                  <div className="font-mono-data text-[10px] text-[#444653] truncate">
                    19900514...
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("198204122008011015", "admin123")}
                  className="px-2.5 py-2 rounded-xl bg-[#ecfdf5] hover:bg-[#d1fae5] border border-[#a7f3d0] text-left cursor-pointer transition"
                >
                  <div className="text-xs font-bold text-[#065f46]">Pengelola</div>
                  <div className="font-mono-data text-[10px] text-[#047857] truncate">
                    19820412...
                  </div>
                </button>
              </div>
            </div>
          </div>

          <p className="text-center text-xs text-[#444653]">
            Terproteksi sesi terenkripsi HMAC 14 hari • Jam server resmi WIB
          </p>
        </div>
      </div>
    </div>
  );
}
