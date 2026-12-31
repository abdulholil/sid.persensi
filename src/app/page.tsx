"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  FilePlus2,
  Flag,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { MobileShell } from "@/components/shell/MobileShell";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface HomeData {
  serverTimeMs: number;
  wib: {
    dateStr: string;
    formattedDate: string;
    monthKey: string;
  };
  user: {
    id: string;
    employeeId: string;
    name: string;
    role: string;
    positionTitle: string;
    unitOrRegu: string;
    postName: string;
    mustChangePassword?: boolean;
  };
  institution: {
    name: string;
  } | null;
  targetGeofence: {
    name: string;
    lat: number;
    lng: number;
    radiusMeters: number;
  };
  activeShift: {
    shiftDate: string;
    shiftCode: string;
    definition: {
      label: string;
      shortLabel: string;
      timeRange: string;
    };
    canCheckIn: boolean;
    isShiftRunning: boolean;
    isLateNow: boolean;
    lateMinutesIfNow: number;
    lockReason: string | null;
    onTimeUntilIso: string;
    shiftEndIso: string;
  } | null;
  activeAttendance: {
    id: string;
    status: string;
    checkInAt: string | null;
    checkOutAt: string | null;
    checkInDistanceM: number | null;
  } | null;
  activeLeave: {
    id: string;
    type: string;
    status: string;
  } | null;
  apel: {
    record: { id: string; checkInAt: string | null; status: string } | null;
    windowOpen: boolean;
  };
  stats: {
    H: number;
    T: number;
    PC: number;
    I: number;
    S: number;
    C: number;
    DL: number;
    A: number;
    totalLateMinutes: number;
  };
  recentReports: Array<{
    id: string;
    category: string;
    locationName: string;
    description: string;
    level: string;
    createdAt: string;
    photos: string[];
  }>;
}

function haversineClient(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const rad = (v: number) => (v * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function formatTimeWib(iso: string | null) {
  if (!iso) return "--:--";
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(
    d.getUTCMinutes()
  ).padStart(2, "0")} WIB`;
}

export default function EmployeeHomePage() {
  const router = useRouter();
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [clockText, setClockText] = useState("--:--:--");
  const [distanceM, setDistanceM] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  useEffect(() => {
    let offsetMs = 0;
    let timerId: ReturnType<typeof setInterval> | null = null;

    fetch("/api/employee/home")
      .then(async (res) => {
        if (res.status === 401) {
          await fetch("/api/auth/logout", { method: "POST" });
          router.replace("/login");
          return null;
        }
        return res.json();
      })
      .then((json: HomeData | null) => {
        if (!json) return;
        if (json.user?.mustChangePassword) {
          router.replace("/profil/password?wajib=1");
          return;
        }
        setData(json);
        setLoading(false);
        offsetMs = json.serverTimeMs - Date.now();

        const tick = () => {
          const wib = new Date(Date.now() + offsetMs + 7 * 3600 * 1000);
          setClockText(
            `${String(wib.getUTCHours()).padStart(2, "0")}:${String(
              wib.getUTCMinutes()
            ).padStart(2, "0")}:${String(wib.getUTCSeconds()).padStart(2, "0")}`
          );
        };
        tick();
        timerId = setInterval(tick, 1000);

        if ("geolocation" in navigator) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const dist = haversineClient(
                pos.coords.latitude,
                pos.coords.longitude,
                json.targetGeofence.lat,
                json.targetGeofence.lng
              );
              setDistanceM(dist);
            },
            () => {
              setGpsError("Izin lokasi belum aktif");
            },
            { enableHighAccuracy: true, timeout: 8000 }
          );
        }
      })
      .catch(() => setLoading(false));

    return () => {
      if (timerId) clearInterval(timerId);
    };
  }, [router]);

  if (loading || !data) {
    return (
      <MobileShell>
        <div className="space-y-4 animate-pulse">
          <div className="h-16 rounded-2xl bg-slate-200" />
          <div className="h-56 rounded-3xl bg-slate-200" />
          <div className="h-14 rounded-full bg-slate-200" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-24 rounded-2xl bg-slate-200" />
            <div className="h-24 rounded-2xl bg-slate-200" />
          </div>
        </div>
      </MobileShell>
    );
  }

  const shift = data.activeShift;
  const att = data.activeAttendance;
  const leave = data.activeLeave;
  const shiftCode = shift?.shiftCode ?? "L";
  const gradientClass = `shift-gradient-${shiftCode}`;

  const checkedIn = Boolean(att?.checkInAt);
  const checkedOut = Boolean(att?.checkOutAt);
  const inRadius =
    distanceM !== null && distanceM <= data.targetGeofence.radiusMeters;

  const leaveCount = data.stats.I + data.stats.S + data.stats.C + data.stats.DL;

  return (
    <MobileShell
      institutionName={data.institution?.name}
      userRole={data.user.role}
      gpsActive={distanceM !== null && !gpsError}
    >
      <div className="space-y-4">
        {/* Greeting Header */}
        <section className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-full bg-[#00288e] text-white font-extrabold text-base flex items-center justify-center shrink-0 border-2 border-[#dde1ff]">
              {data.user.name
                .split(" ")
                .slice(0, 2)
                .map((s) => s[0])
                .join("")}
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold text-[#131b2e] truncate">
                Halo, {data.user.name}
              </h1>
              <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                <span className="px-2 py-0.5 rounded-full bg-[#eaedff] text-[#00288e] text-[11px] font-bold">
                  {data.user.unitOrRegu}
                </span>
                <span className="text-xs text-[#444653] flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5" />
                  {data.wib.formattedDate}
                </span>
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#444653]">
              Status Tugas
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#065f46]">
              <span className="w-2 h-2 rounded-full bg-[#10b981]" />
              {shift && shiftCode !== "L" ? "Terjadwal" : "Lepas Piket"}
            </span>
          </div>
        </section>

        {/* Chronobiological Shift Hero Card */}
        <section
          className={`${gradientClass} text-white rounded-3xl p-5 shadow-[0_4px_14px_rgba(30,64,175,0.18)] space-y-4`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                {shift?.definition.label ?? "Tidak Ada Shift Hari Ini"}
              </span>
              {shift && shiftCode !== "L" && (
                <div className="text-xs text-white/85 font-medium pl-1">
                  Jam Tugas: {shift.definition.timeRange}
                </div>
              )}
            </div>

            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-white/80 font-semibold">
                Jam Server
              </div>
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6ffbbe]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#6ffbbe]" />
                Sinkron WIB
              </div>
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-white/80 font-semibold">
              Jam Resmi Server WIB
            </div>
            <div className="font-mono-data text-4xl font-extrabold tracking-tight">
              {clockText} <span className="text-base font-bold opacity-85">WIB</span>
            </div>
          </div>

          {/* Window Status Banner */}
          <div className="rounded-2xl bg-white/15 backdrop-blur-xs px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Clock className="w-5 h-5 shrink-0 text-[#6ffbbe]" />
              <div className="min-w-0">
                <div className="text-sm font-bold leading-tight truncate">
                  {leave
                    ? `Pengajuan ${leave.type} (${leave.status === "approved" ? "Disetujui" : "Menunggu"})`
                    : checkedOut
                    ? "Shift Selesai — Terima Kasih"
                    : checkedIn
                    ? `Sudah Absen Datang (${formatTimeWib(att?.checkInAt ?? null)})`
                    : shift?.canCheckIn
                    ? shift.isLateNow
                      ? `Jendela Terbuka (Terlambat +${shift.lateMinutesIfNow} mnt)`
                      : "Jendela Absen Datang Terbuka"
                    : shift?.lockReason ?? "Tidak ada jadwal aktif"}
                </div>
                <div className="text-xs text-white/80 truncate">
                  {shift && shiftCode !== "L"
                    ? `Batas tepat waktu: ${formatTimeWib(shift.onTimeUntilIso)}`
                    : "Nikmati waktu istirahat Anda"}
                </div>
              </div>
            </div>
            {att?.status && <StatusBadge code={att.status} />}
          </div>

          {/* Geofence Location Strip */}
          <div className="rounded-2xl bg-black/20 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-4 h-4 shrink-0 text-[#6ffbbe]" />
              <div className="min-w-0">
                <div className="font-bold truncate">{data.targetGeofence.name}</div>
                <div className="text-white/80 truncate">
                  {gpsError
                    ? gpsError
                    : distanceM !== null
                    ? `${distanceM}m dari titik pusat • Maks ${data.targetGeofence.radiusMeters}m`
                    : "Memindai koordinat GPS..."}
                </div>
              </div>
            </div>
            {distanceM !== null && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                  inRadius
                    ? "bg-[#6ffbbe] text-[#002113]"
                    : "bg-[#fee2e2] text-[#991b1b]"
                }`}
              >
                {inRadius ? "Dalam Radius" : "Luar Radius"}
              </span>
            )}
          </div>
        </section>

        {/* Primary Action Buttons */}
        <section className="space-y-2.5">
          {leave ? (
            <div className="h-14 rounded-full bg-slate-100 border border-slate-200 px-5 flex items-center justify-center gap-2 text-sm font-bold text-[#444653]">
              <Lock className="w-4 h-4" />
              <span>Tombol Absen Terkunci (Ada Pengajuan {leave.type})</span>
            </div>
          ) : !checkedIn ? (
            shift?.canCheckIn ? (
              <Link
                href="/presensi/kamera?mode=datang"
                className="h-14 rounded-full bg-[#1e40af] hover:bg-[#00288e] text-white px-6 flex items-center justify-center gap-2.5 font-extrabold text-sm shadow-md transition"
              >
                <Camera className="w-5 h-5" />
                <span>ABSEN DATANG SEKARANG</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <div className="h-13 rounded-full bg-slate-100 border border-slate-200 px-5 flex items-center justify-center gap-2 text-sm font-semibold text-[#444653]">
                <Lock className="w-4 h-4" />
                <span>{shift?.lockReason ?? "Absen Datang Terkunci"}</span>
              </div>
            )
          ) : !checkedOut ? (
            <Link
              href={`/presensi/kamera?mode=pulang&attendanceId=${att?.id}`}
              className="h-14 rounded-full bg-[#047857] hover:bg-[#065f46] text-white px-6 flex items-center justify-center gap-2.5 font-extrabold text-sm shadow-md transition"
            >
              <Camera className="w-5 h-5" />
              <span>ABSEN PULANG SEKARANG</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <div className="h-14 rounded-full bg-[#d1fae5] border border-[#a7f3d0] text-[#065f46] px-5 flex items-center justify-center gap-2 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              <span>Presensi Shift Hari Ini Lengkap</span>
            </div>
          )}

          {/* SIMASTEN Presensi Apel Button */}
          <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#131b2e] flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-[#0058be]" />
                <span>Presensi Apel Pagi (SIMASTEN)</span>
              </div>
              <div className="text-[11px] text-[#444653] mt-0.5">
                {data.apel.record?.checkInAt
                  ? `Tercatat pukul ${formatTimeWib(data.apel.record.checkInAt)}`
                  : data.apel.windowOpen
                  ? "Jendela apel pagi aktif (06:00–09:30 WIB)"
                  : "Tersedia untuk apel pagi / kegiatan kedinasan"}
              </div>
            </div>
            {data.apel.record?.checkInAt ? (
              <StatusBadge code="H" customLabel="Apel Sah" />
            ) : (
              <Link
                href="/presensi/kamera?mode=apel"
                className="shrink-0 px-3.5 py-2 rounded-xl bg-[#eaedff] hover:bg-[#dde1ff] text-[#00288e] text-xs font-bold transition"
              >
                Absen Apel
              </Link>
            )}
          </div>
        </section>

        {/* Monthly Stats */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#131b2e]">
              Statistik Bulan Berjalan
            </h2>
            <span className="text-xs font-semibold text-[#444653]">
              {data.wib.monthKey}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#ecfdf5] border border-[#a7f3d0] p-3.5">
              <div className="flex items-center justify-between">
                <StatusBadge code="H" customLabel="Hadir (H)" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#065f46] tabular-nums">
                {data.stats.H} <span className="text-xs font-semibold">Hari</span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#fffbeb] border border-[#fde68a] p-3.5">
              <StatusBadge code="T" customLabel="Terlambat (T)" />
              <div className="mt-2 text-2xl font-extrabold text-[#92400e] tabular-nums">
                {data.stats.T} <span className="text-xs font-semibold">Kali</span>
              </div>
              <div className="text-[11px] text-[#92400e]">
                Selisih {data.stats.totalLateMinutes} menit
              </div>
            </div>

            <div className="rounded-2xl bg-[#eef2ff] border border-[#c7d2fe] p-3.5">
              <StatusBadge code="I" customLabel="Izin / Sakit / C / DL" />
              <div className="mt-2 text-2xl font-extrabold text-[#3730a3] tabular-nums">
                {leaveCount} <span className="text-xs font-semibold">Hari</span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#fff7ed] border border-[#fed7aa] p-3.5">
              <StatusBadge code="PC" customLabel="Pulang Cepat" />
              <div className="mt-2 text-2xl font-extrabold text-[#9a3412] tabular-nums">
                {data.stats.PC} <span className="text-xs font-semibold">Kali</span>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Actions */}
        <section className="space-y-2">
          <h2 className="text-sm font-extrabold text-[#131b2e]">Akses Cepat</h2>
          <div className="grid grid-cols-3 gap-2.5">
            <Link
              href="/laporan"
              className="rounded-2xl bg-white border border-slate-200 p-3 flex flex-col items-center text-center gap-1.5 hover:border-[#0058be] transition"
            >
              <span className="w-9 h-9 rounded-xl bg-[#eaedff] text-[#00288e] flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-[#131b2e] leading-tight">
                Laporan Tugas
              </span>
            </Link>
            <Link
              href="/pengajuan"
              className="rounded-2xl bg-white border border-slate-200 p-3 flex flex-col items-center text-center gap-1.5 hover:border-[#0058be] transition"
            >
              <span className="w-9 h-9 rounded-xl bg-[#ede9fe] text-[#5b21b6] flex items-center justify-center">
                <FilePlus2 className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-[#131b2e] leading-tight">
                Izin / Cuti / DL
              </span>
            </Link>
            <Link
              href="/jadwal"
              className="rounded-2xl bg-white border border-slate-200 p-3 flex flex-col items-center text-center gap-1.5 hover:border-[#0058be] transition"
            >
              <span className="w-9 h-9 rounded-xl bg-[#d1fae5] text-[#065f46] flex items-center justify-center">
                <CalendarDays className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-[#131b2e] leading-tight">
                Jadwal Shift
              </span>
            </Link>
          </div>
        </section>

        {/* Recent Reports */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#131b2e]">
              Laporan Terbaru Hari Ini
            </h2>
            <Link href="/laporan" className="text-xs font-bold text-[#0058be]">
              Lihat Semua →
            </Link>
          </div>

          {data.recentReports.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-4 text-center text-xs text-[#444653]">
              Belum ada laporan tugas yang dikirim hari ini.
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.recentReports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#131b2e] truncate">
                      {rep.category} • {rep.locationName}
                    </span>
                    <StatusBadge code={rep.level} />
                  </div>
                  <p className="text-xs text-[#444653] line-clamp-2">
                    {rep.description}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </MobileShell>
  );
}
