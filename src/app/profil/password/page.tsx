"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, KeyRound, ShieldAlert } from "lucide-react";
import Link from "next/link";

function ChangePasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const mandatory = params.get("wajib") === "1";

  const [userRole, setUserRole] = useState<string>("pegawai");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (r) => {
        if (r.status === 401) {
          router.replace("/login");
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (d?.user?.role) setUserRole(d.user.role);
      })
      .catch(() => {});
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError("Kata sandi baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    if (newPassword === oldPassword) {
      setError("Kata sandi baru tidak boleh sama dengan kata sandi lama.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengganti kata sandi.");
        setLoading(false);
        return;
      }
      setSuccess(true);
      setTimeout(() => {
        router.push(userRole === "pengelola" ? "/admin" : "/");
        router.refresh();
      }, 1000);
    } catch {
      setError("Terjadi kesalahan jaringan.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf8ff] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-lg p-6 space-y-5">
        {!mandatory && (
          <Link
            href="/profil"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0058be] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Profil
          </Link>
        )}

        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#eaedff] text-[#00288e] flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-[#131b2e]">
              Ganti Kata Sandi
            </h1>
            <p className="text-xs text-[#444653]">
              Minimal 6 karakter, berbeda dari kata sandi sebelumnya.
            </p>
          </div>
        </div>

        {mandatory && (
          <div className="rounded-xl bg-[#fef3c7] border border-[#fde68a] text-[#92400e] px-4 py-3 text-xs font-semibold flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Kata sandi Anda baru saja direset pengelola. Wajib mengganti kata sandi
              sebelum melanjutkan ke aplikasi.
            </span>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] px-4 py-3 text-sm font-medium">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-xl bg-[#d1fae5] border border-[#a7f3d0] text-[#065f46] px-4 py-3 text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Kata sandi berhasil diperbarui. Mengalihkan...
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="oldPass" className="text-xs font-bold text-[#444653]">
              Kata Sandi Lama
            </label>
            <input
              id="oldPass"
              type="password"
              required
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border-[1.5px] border-[#cbd5e1] text-sm focus:outline-none focus:border-[#0058be]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="newPass" className="text-xs font-bold text-[#444653]">
              Kata Sandi Baru (Min. 6 karakter)
            </label>
            <input
              id="newPass"
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border-[1.5px] border-[#cbd5e1] text-sm focus:outline-none focus:border-[#0058be]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="confirmPass" className="text-xs font-bold text-[#444653]">
              Konfirmasi Kata Sandi Baru
            </label>
            <input
              id="confirmPass"
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border-[1.5px] border-[#cbd5e1] text-sm focus:outline-none focus:border-[#0058be]"
            />
          </div>

          <button
            type="submit"
            disabled={loading || success}
            className="w-full h-12 rounded-full bg-[#1e40af] hover:bg-[#00288e] text-white font-bold text-sm transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function ChangePasswordPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Memuat...</div>}>
      <ChangePasswordForm />
    </Suspense>
  );
}
