"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  Smartphone,
} from "lucide-react";
import { MobileShell } from "@/components/shell/MobileShell";

interface ProfilePayload {
  user: {
    employeeId: string;
    name: string;
    role: string;
    positionTitle: string;
    unitOrRegu: string;
    phone: string;
    postName: string | null;
  };
  institution: {
    name: string;
    address: string;
    radiusMeters: number;
  } | null;
}

export default function ProfilPage() {
  const router = useRouter();
  const [data, setData] = useState<ProfilePayload | null>(null);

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
        if (d) setData(d);
      });
  }, [router]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <MobileShell
      institutionName={data?.institution?.name}
      userRole={data?.user.role}
    >
      <div className="space-y-4">
        <h1 className="text-xl font-extrabold text-[#131b2e]">
          Profil & Akun Pegawai
        </h1>

        {data ? (
          <>
            <div className="rounded-3xl bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-[#00288e] text-white font-extrabold text-xl flex items-center justify-center">
                  {data.user.name
                    .split(" ")
                    .slice(0, 2)
                    .map((s) => s[0])
                    .join("")}
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-[#131b2e]">
                    {data.user.name}
                  </h2>
                  <div className="font-mono-data text-xs font-semibold text-[#0058be]">
                    ID/NIP: {data.user.employeeId}
                  </div>
                  <div className="text-xs text-[#444653]">
                    {data.user.positionTitle} • {data.user.unitOrRegu}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-[#444653]">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#0058be]" />
                  <span>{data.institution?.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#047857]" />
                  <span>
                    Pos Utama: {data.user.postName ?? "Umum"} (Radius{" "}
                    {data.institution?.radiusMeters ?? 80}m)
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden">
              <Link
                href="/profil/password"
                className="flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 transition"
              >
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#eaedff] text-[#00288e] flex items-center justify-center">
                    <KeyRound className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#131b2e]">
                      Ganti Kata Sandi
                    </div>
                    <div className="text-[11px] text-[#444653]">
                      Perbarui kata sandi akun secara mandiri
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#0058be]">Ubah →</span>
              </Link>

              {data.user.role === "pengelola" && (
                <Link
                  href="/admin"
                  className="flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 transition"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-xl bg-[#d1fae5] text-[#065f46] flex items-center justify-center">
                      <LayoutDashboard className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-bold text-[#131b2e]">
                        Buka Konsol Pengelola
                      </div>
                      <div className="text-[11px] text-[#444653]">
                        Dashboard, jadwal, persetujuan & rekap PDF
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#065f46]">Buka →</span>
                </Link>
              )}
            </div>

            <div className="rounded-2xl bg-[#f2f3ff] border border-[#dce1ff] p-4 space-y-2 text-xs text-[#444653]">
              <div className="font-extrabold text-[#00288e] flex items-center gap-1.5">
                <Smartphone className="w-4 h-4" />
                <span>Cara Pasang di Layar Utama (PWA)</span>
              </div>
              <p>
                <strong>Android Chrome:</strong> Menu titik tiga →{" "}
                <em>Instal Aplikasi</em>. <strong>iPhone Safari:</strong> Tombol{" "}
                <em>Bagikan</em> → <em>Tambah ke Layar Utama</em>.
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full h-12 rounded-full bg-[#fee2e2] hover:bg-[#fecaca] text-[#991b1b] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar dari Aplikasi</span>
            </button>
          </>
        ) : (
          <div className="h-44 rounded-3xl bg-slate-200 animate-pulse" />
        )}
      </div>
    </MobileShell>
  );
}
