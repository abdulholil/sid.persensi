import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { scheduleDriveSync } from "@/lib/gdrive";
import { haversineMeters, parseCoordinate } from "@/lib/geo";
import { ensureSqliteOptimized, prisma } from "@/lib/prisma";
import { saveBase64Upload } from "@/lib/storage";
import {
  evaluateShiftWindow,
  getWibParts,
  pickCurrentRelevantSchedule,
} from "@/lib/wib";

export async function POST(req: Request) {
  await ensureSqliteOptimized();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Belum login." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const mode: "harian" | "apel" = body.mode === "apel" ? "apel" : "harian";
    const lat = parseCoordinate(body.lat);
    const lng = parseCoordinate(body.lng);
    const accuracy = body.accuracy != null ? Number(body.accuracy) : null;
    const photoBase64 = typeof body.photoBase64 === "string" ? body.photoBase64 : "";
    const readinessStatus =
      body.readinessStatus === "catatan" ? "catatan" : "siap";
    const note = String(body.note ?? "").trim().slice(0, 280);

    const now = new Date();
    const wib = getWibParts(now);

    const [institution, schedules] = await Promise.all([
      prisma.institutionSettings.findUnique({ where: { id: "default" } }),
      prisma.schedule.findMany({
        where: {
          userId: user.id,
          date: { in: [wib.prevDateStr, wib.dateStr, wib.nextDateStr] },
        },
        include: { post: true },
      }),
    ]);

    const tolerance = institution?.lateToleranceMinutes ?? 30;
    const requireGps = institution?.requireGps ?? true;
    const requireSelfie = institution?.requireSelfie ?? true;

    const relevant = pickCurrentRelevantSchedule(schedules, tolerance, now);
    const targetDate = mode === "apel" ? wib.dateStr : relevant?.shiftDate ?? wib.dateStr;
    const targetShiftCode =
      mode === "apel"
        ? relevant?.shiftCode && relevant.shiftCode !== "L"
          ? relevant.shiftCode
          : "R"
        : relevant?.shiftCode ?? "";

    if (mode === "harian") {
      if (!relevant || relevant.shiftCode === "L") {
        return NextResponse.json(
          { error: "Tidak ada shift tugas aktif atau Anda sedang Lepas Piket / Libur." },
          { status: 400 }
        );
      }

      const leaveLock = await prisma.leaveRequest.findFirst({
        where: {
          userId: user.id,
          date: targetDate,
          shiftCode: targetShiftCode,
          status: { in: ["pending", "approved"] },
        },
      });
      if (leaveLock) {
        return NextResponse.json(
          {
            error:
              "Tombol presensi terkunci karena Anda telah mengajukan Izin/Sakit/Cuti/Dinas Luar untuk shift ini.",
          },
          { status: 400 }
        );
      }

      const evaluated = evaluateShiftWindow(targetDate, targetShiftCode, tolerance, now);
      if (!evaluated.canCheckIn) {
        return NextResponse.json(
          { error: evaluated.lockReason ?? "Di luar jendela waktu absen datang." },
          { status: 400 }
        );
      }
    }

    // Validasi GPS & radius Haversine
    const activeSched = schedules.find((s) => s.date === targetDate);
    const targetPost = activeSched?.post ?? user.post;
    const centerLat = targetPost?.lat ?? institution?.centerLat ?? -6.1825;
    const centerLng = targetPost?.lng ?? institution?.centerLng ?? 106.6378;
    const maxRadius = targetPost?.radiusMeters ?? institution?.radiusMeters ?? 80;

    let distanceMeters = 0;
    if (requireGps) {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return NextResponse.json(
          { error: "Koordinat GPS tidak ditemukan. Aktifkan layanan lokasi perangkat Anda." },
          { status: 400 }
        );
      }
      if (institution?.blockMockGps && accuracy !== null && accuracy < 0) {
        return NextResponse.json(
          { error: "Data akurasi GPS tidak valid (terindikasi lokasi palsu)." },
          { status: 400 }
        );
      }
      distanceMeters = haversineMeters(lat, lng, centerLat, centerLng);
      if (distanceMeters > maxRadius) {
        return NextResponse.json(
          {
            error: `Posisi Anda berada ${distanceMeters} meter dari titik pusat (maksimal ${maxRadius} meter). Dekati area instansi untuk melakukan presensi.`,
            distanceMeters,
            maxRadius,
          },
          { status: 400 }
        );
      }
    } else if (Number.isFinite(lat) && Number.isFinite(lng)) {
      distanceMeters = haversineMeters(lat, lng, centerLat, centerLng);
    }

    if (requireSelfie && !photoBase64) {
      return NextResponse.json(
        { error: "Swafoto (selfie) wajib diambil melalui kamera sebelum mengirim presensi." },
        { status: 400 }
      );
    }

    // Cek duplikasi (idempoten)
    const existing = await prisma.attendance.findUnique({
      where: {
        userId_date_shiftCode_attendanceType: {
          userId: user.id,
          date: targetDate,
          shiftCode: targetShiftCode,
          attendanceType: mode,
        },
      },
    });

    if (existing && existing.checkInAt) {
      return NextResponse.json(
        { error: `Anda sudah melakukan presensi ${mode === "apel" ? "Apel" : "Datang"} untuk sesi ini.` },
        { status: 409 }
      );
    }

    const photoPath = photoBase64 ? saveBase64Upload(photoBase64, "selfies") : null;

    let status: "H" | "T" = "H";
    let lateMinutes = 0;
    if (mode === "harian" && relevant) {
      if (relevant.isLateNow) {
        status = "T";
        lateMinutes = relevant.lateMinutesIfNow;
      }
    }

    const attendance = await prisma.attendance.upsert({
      where: {
        userId_date_shiftCode_attendanceType: {
          userId: user.id,
          date: targetDate,
          shiftCode: targetShiftCode,
          attendanceType: mode,
        },
      },
      update: {
        checkInAt: now,
        status,
        checkInPhoto: photoPath,
        checkInLat: Number.isFinite(lat) ? lat : null,
        checkInLng: Number.isFinite(lng) ? lng : null,
        checkInAccuracyM: Number.isFinite(accuracy) ? accuracy : null,
        checkInDistanceM: distanceMeters,
        lateMinutes,
        readinessStatus,
        note,
      },
      create: {
        userId: user.id,
        date: targetDate,
        shiftCode: targetShiftCode,
        attendanceType: mode,
        checkInAt: now,
        status,
        checkInPhoto: photoPath,
        checkInLat: Number.isFinite(lat) ? lat : null,
        checkInLng: Number.isFinite(lng) ? lng : null,
        checkInAccuracyM: Number.isFinite(accuracy) ? accuracy : null,
        checkInDistanceM: distanceMeters,
        lateMinutes,
        readinessStatus,
        note,
      },
    });

    scheduleDriveSync();

    return NextResponse.json({
      attendance,
      distanceMeters,
      status,
    });
  } catch (err) {
    console.error("Check-in error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mencatat presensi masuk." },
      { status: 500 }
    );
  }
}
