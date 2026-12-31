"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { MobileShell } from "@/components/shell/MobileShell";
import {
  captureVideoFrameWithWatermark,
  compressFileToDataUrl,
} from "@/lib/client-image";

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

interface TargetInfo {
  user: { name: string; employeeId: string; role: string };
  institution: { name: string; requireGps: boolean; requireSelfie: boolean } | null;
  targetGeofence: { name: string; lat: number; lng: number; radiusMeters: number };
  activeShift: { shiftCode: string; definition: { shortLabel: string } } | null;
  serverTimeMs: number;
}

function CameraVerifyInner() {
  const router = useRouter();
  const params = useSearchParams();
  const mode =
    params.get("mode") === "pulang"
      ? "pulang"
      : params.get("mode") === "apel"
      ? "apel"
      : "datang";
  const attendanceId = params.get("attendanceId") || "";

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [info, setInfo] = useState<TargetInfo | null>(null);
  const [wibClock, setWibClock] = useState("--:--:-- WIB");
  const [coords, setCoords] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
    distanceM: number;
  } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [camError, setCamError] = useState<string | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [readinessStatus, setReadinessStatus] = useState<"siap" | "catatan">("siap");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchGps = useCallback((targetLat: number, targetLng: number) => {
    setGpsError(null);
    if (!("geolocation" in navigator)) {
      setGpsError("Perangkat tidak mendukung layanan GPS.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const dist = haversineClient(
          pos.coords.latitude,
          pos.coords.longitude,
          targetLat,
          targetLng
        );
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          distanceM: dist,
        });
      },
      (err) => {
        setGpsError(
          err.code === 1
            ? "Izin lokasi ditolak browser. Aktifkan GPS untuk melanjutkan."
            : "Gagal mengunci sinyal GPS. Coba muat ulang."
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, []);

  const startCamera = useCallback(async (isCancelled?: () => boolean) => {
    setCamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      if (isCancelled?.()) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      if (!isCancelled?.()) {
        setCamError(
          "Kamera depan tidak tersedia atau izin kamera ditolak. Anda tetap dapat mengunggah foto langsung jika perangkat tidak memiliki kamera."
        );
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let offsetMs = 0;
    let clockTimer: ReturnType<typeof setInterval> | null = null;

    fetch("/api/employee/home")
      .then(async (r) => {
        if (r.status === 401) {
          router.replace("/login");
          return null;
        }
        return r.json();
      })
      .then((json: TargetInfo | null) => {
        if (!json || cancelled) return;
        setInfo(json);
        offsetMs = json.serverTimeMs - Date.now();
        clockTimer = setInterval(() => {
          const wib = new Date(Date.now() + offsetMs + 7 * 3600 * 1000);
          setWibClock(
            `${String(wib.getUTCHours()).padStart(2, "0")}:${String(
              wib.getUTCMinutes()
            ).padStart(2, "0")}:${String(wib.getUTCSeconds()).padStart(2, "0")} WIB`
          );
        }, 1000);
        fetchGps(json.targetGeofence.lat, json.targetGeofence.lng);
      });

    startCamera(() => cancelled);

    return () => {
      cancelled = true;
      if (clockTimer) clearInterval(clockTimer);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [fetchGps, router, startCamera]);

  const handleCapture = () => {
    if (!videoRef.current || !info) return;
    if (videoRef.current.readyState < 2 || videoRef.current.videoWidth === 0) {
      setSubmitError("Kamera masih memuat video, tunggu sebentar lalu coba lagi.");
      return;
    }
    setSubmitError(null);
    const dataUrl = captureVideoFrameWithWatermark(
      videoRef.current,
      `${wibClock} • ${info.user.employeeId}`,
      `${info.targetGeofence.name}${coords ? ` (${coords.distanceM}m)` : ""}`
    );
    setCapturedPhoto(dataUrl);
  };

  const handleFallbackUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressFileToDataUrl(file, 720, 0.8);
    setCapturedPhoto(compressed);
  };

  const handleSubmit = async () => {
    if (!info) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const endpoint =
        mode === "pulang"
          ? "/api/attendance/check-out"
          : "/api/attendance/check-in";

      const payload =
        mode === "pulang"
          ? {
              attendanceId,
              lat: coords?.lat,
              lng: coords?.lng,
              accuracy: coords?.accuracy,
              photoBase64: capturedPhoto ?? "",
              note,
            }
          : {
              mode: mode === "apel" ? "apel" : "harian",
              lat: coords?.lat,
              lng: coords?.lng,
              accuracy: coords?.accuracy,
              photoBase64: capturedPhoto ?? "",
              readinessStatus,
              note,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json.error || "Presensi ditolak server.");
        setSubmitting(false);
        return;
      }

      setSuccessMsg(
        `Presensi berhasil dicatat dengan status ${json.status} (Jarak ${json.distanceMeters}m).`
      );
      setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1100);
    } catch {
      setSubmitError("Gagal terhubung ke server presensi.");
      setSubmitting(false);
    }
  };

  const radiusMax = info?.targetGeofence.radiusMeters ?? 80;
  const inRadius = coords !== null && coords.distanceM <= radiusMax;
  const requireGps = info?.institution?.requireGps ?? true;
  const requireSelfie = info?.institution?.requireSelfie ?? true;
  const canSubmit =
    (!requireSelfie || Boolean(capturedPhoto)) &&
    (!requireGps || inRadius) &&
    !submitting &&
    !successMsg;

  return (
    <MobileShell
      institutionName={info?.institution?.name}
      userRole={info?.user.role}
      gpsActive={Boolean(coords)}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#00288e]"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </Link>
          <span className="px-3 py-1 rounded-full bg-[#d1fae5] text-[#065f46] text-[11px] font-bold uppercase">
            {mode === "apel"
              ? "Presensi Apel"
              : mode === "pulang"
              ? "Presensi Pulang"
              : "Presensi Masuk"}
          </span>
        </div>

        <div>
          <h1 className="text-xl font-extrabold text-[#131b2e]">
            Verifikasi Swafoto & GPS
          </h1>
          <p className="text-xs text-[#444653]">
            Pastikan wajah terlihat jelas dan posisi Anda berada di dalam radius{" "}
            {radiusMax} meter.
          </p>
        </div>

        {/* 1:1 Camera HUD */}
        <div className="relative aspect-square w-full rounded-3xl overflow-hidden bg-slate-900 border-2 border-slate-200 shadow-lg">
          {capturedPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={capturedPhoto}
              alt="Hasil swafoto presensi"
              className="w-full h-full object-cover"
            />
          ) : camError ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 text-white space-y-3">
              <Camera className="w-10 h-10 text-amber-300" />
              <p className="text-xs text-slate-200 leading-relaxed">{camError}</p>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#1e40af] text-white text-xs font-bold cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Ambil / Unggah Foto Kamera</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="user"
                  className="hidden"
                  onChange={handleFallbackUpload}
                />
              </label>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
              {/* Face guide circle */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-56 h-56 rounded-full border-2 border-dashed border-[#6ffbbe]/85" />
              </div>
            </>
          )}

          {/* Bottom HUD watermark */}
          <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-slate-950/75 backdrop-blur-xs px-3.5 py-2.5 text-white flex items-center justify-between gap-2">
            <div>
              <div className="font-mono-data text-xs font-bold text-[#6ffbbe]">
                {wibClock}
              </div>
              <div className="text-[11px] text-slate-200 truncate">
                {info?.targetGeofence.name ?? "Memuat lokasi..."}
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-white/15 font-mono-data text-[10px]">
              {info?.activeShift?.definition.shortLabel ?? "WIB"}
            </span>
          </div>
        </div>

        {/* Camera Action */}
        <div className="flex gap-2.5">
          {!capturedPhoto ? (
            <button
              type="button"
              disabled={Boolean(camError)}
              onClick={handleCapture}
              className="flex-1 h-12 rounded-full bg-[#1e40af] hover:bg-[#00288e] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Ambil Swafoto</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCapturedPhoto(null)}
              className="flex-1 h-11 rounded-xl border border-slate-300 bg-white text-[#131b2e] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Ambil Ulang Foto</span>
            </button>
          )}
        </div>

        {/* GPS Radar Card */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#0058be]" />
              <div>
                <div className="text-sm font-extrabold text-[#131b2e]">
                  Validasi Radius Geofence
                </div>
                <div className="text-[11px] text-[#444653]">
                  Batas maksimal {radiusMax} meter dari titik pusat
                </div>
              </div>
            </div>

            {coords ? (
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  inRadius
                    ? "bg-[#d1fae5] text-[#065f46]"
                    : "bg-[#fee2e2] text-[#991b1b]"
                }`}
              >
                {inRadius
                  ? `VALID (${coords.distanceM}m)`
                  : `LUAR RADIUS (${coords.distanceM}m)`}
              </span>
            ) : (
              <button
                type="button"
                onClick={() =>
                  info && fetchGps(info.targetGeofence.lat, info.targetGeofence.lng)
                }
                className="text-xs font-bold text-[#0058be] cursor-pointer"
              >
                Refresh GPS
              </button>
            )}
          </div>

          {gpsError && (
            <div className="rounded-xl bg-[#fee2e2] text-[#991b1b] p-3 text-xs font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{gpsError}</span>
            </div>
          )}

          {coords && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#444653]">
                  Koordinat Anda
                </div>
                <div className="font-mono-data text-[#131b2e]">
                  {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#444653]">
                  Akurasi Perangkat
                </div>
                <div className="font-mono-data text-[#065f46]">
                  ±{coords.accuracy} meter
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Readiness & Optional Note */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
          <div className="text-xs font-bold text-[#131b2e]">
            Kondisi Kesiapan & Catatan (Opsional)
          </div>
          {mode !== "pulang" && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setReadinessStatus("siap")}
                className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                  readinessStatus === "siap"
                    ? "bg-[#ecfdf5] border-[#047857] text-[#065f46]"
                    : "bg-white border-slate-200 text-[#444653]"
                }`}
              >
                Sehat & Siap Tugas
              </button>
              <button
                type="button"
                onClick={() => setReadinessStatus("catatan")}
                className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                  readinessStatus === "catatan"
                    ? "bg-[#fef3c7] border-[#b45309] text-[#92400e]"
                    : "bg-white border-slate-200 text-[#444653]"
                }`}
              >
                Ada Catatan Khusus
              </button>
            </div>
          )}
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan serah terima / perlengkapan (opsional)..."
            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0058be]"
          />
        </div>

        {submitError && (
          <div className="rounded-xl bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] p-3 text-xs font-semibold">
            {submitError}
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl bg-[#d1fae5] border border-[#a7f3d0] text-[#065f46] p-3 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleSubmit}
          className="w-full h-14 rounded-full bg-[#047857] hover:bg-[#065f46] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg disabled:opacity-45 transition cursor-pointer"
        >
          <ShieldCheck className="w-5 h-5" />
          <span>
            {submitting
              ? "Mengirim Verifikasi..."
              : requireSelfie && !capturedPhoto
              ? "Ambil Swafoto Terlebih Dahulu"
              : requireGps && !inRadius
              ? "Di Luar Radius Geofence"
              : mode === "pulang"
              ? "KIRIM PRESENSI PULANG"
              : mode === "apel"
              ? "KIRIM PRESENSI APEL"
              : "KIRIM PRESENSI DATANG"}
          </span>
        </button>
      </div>
    </MobileShell>
  );
}

export default function CameraVerifyPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Memuat kamera...</div>}>
      <CameraVerifyInner />
    </Suspense>
  );
}
