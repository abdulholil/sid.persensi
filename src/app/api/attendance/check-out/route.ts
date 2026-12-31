import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { scheduleDriveSync } from "@/lib/gdrive";
import { haversineMeters, parseCoordinate } from "@/lib/geo";
import { ensureSqliteOptimized, prisma } from "@/lib/prisma";
import { saveBase64Upload } from "@/lib/storage";
import { evaluateShiftWindow } from "@/lib/wib";

export async function POST(req: Request) {
  await ensureSqliteOptimized();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Belum login." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const attendanceId = String(body.attendanceId ?? "").trim();
    if (!attendanceId) {
      return NextResponse.json(
        { error: "ID sesi presensi datang tidak ditemukan." },
        { status: 400 }
      );
    }

    const lat = parseCoordinate(body.lat);
    const lng = parseCoordinate(body.lng);
    const accuracy = body.accuracy != null ? Number(body.accuracy) : null;
    const photoBase64 = typeof body.photoBase64 === "string" ? body.photoBase64 : "";
    const note = String(body.note ?? "").trim().slice(0, 280);

    const [attendance, institution] = await Promise.all([
      prisma.attendance.findFirst({
        where: {
          id: attendanceId,
          userId: user.id,
          attendanceType: "harian",
        },
      }),
      prisma.institutionSettings.findUnique({ where: { id: "default" } }),
    ]);

    if (!attendance || !attendance.checkInAt) {
      return NextResponse.json(
        { error: "Anda harus melakukan presensi datang terlebih dahulu sebelum presensi pulang." },
        { status: 400 }
      );
    }

    if (attendance.checkOutAt) {
      return NextResponse.json(
        { error: "Presensi pulang untuk shift ini sudah tercatat." },
        { status: 409 }
      );
    }

    const tolerance = institution?.lateToleranceMinutes ?? 30;
    const requireGps = institution?.requireGps ?? true;
    const requireSelfie = institution?.requireSelfie ?? true;

    const sched = await prisma.schedule.findUnique({
      where: { userId_date: { userId: user.id, date: attendance.date } },
      include: { post: true },
    });
    const targetPost = sched?.post ?? user.post;
    const centerLat = targetPost?.lat ?? institution?.centerLat ?? -6.1825;
    const centerLng = targetPost?.lng ?? institution?.centerLng ?? 106.6378;
    const maxRadius = targetPost?.radiusMeters ?? institution?.radiusMeters ?? 80;

    let distanceMeters = 0;
    if (requireGps) {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return NextResponse.json(
          { error: "Koordinat GPS tidak tersedia untuk verifikasi presensi pulang." },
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
            error: `Posisi Anda ${distanceMeters} meter dari lokasi (maksimal ${maxRadius} meter).`,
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
        { error: "Swafoto (selfie) wajib diambil saat presensi pulang." },
        { status: 400 }
      );
    }

    const now = new Date();
    const evaluated = evaluateShiftWindow(
      attendance.date,
      attendance.shiftCode,
      tolerance,
      now
    );

    let finalStatus = attendance.status;
    if (evaluated.isEarlyCheckOutIfNow) {
      finalStatus = attendance.status === "T" ? "T+PC" : "PC";
    }

    const photoPath = photoBase64 ? saveBase64Upload(photoBase64, "selfies") : null;

    const updated = await prisma.attendance.update({
      where: { id: attendance.id },
      data: {
        checkOutAt: now,
        checkOutPhoto: photoPath,
        checkOutLat: Number.isFinite(lat) ? lat : null,
        checkOutLng: Number.isFinite(lng) ? lng : null,
        checkOutAccuracyM: Number.isFinite(accuracy) ? accuracy : null,
        checkOutDistanceM: distanceMeters,
        status: finalStatus,
        note: note
          ? attendance.note
            ? `${attendance.note} | Pulang: ${note}`
            : note
          : attendance.note,
      },
    });

    scheduleDriveSync();

    return NextResponse.json({
      attendance: updated,
      distanceMeters,
      status: finalStatus,
    });
  } catch (err) {
    console.error("Check-out error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mencatat presensi pulang." },
      { status: 500 }
    );
  }
}
