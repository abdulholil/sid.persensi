import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { finalizeExpiredShifts } from "@/lib/evaluator";
import { prisma } from "@/lib/prisma";
import {
  getWibParts,
  isApelWindowOpen,
  pickCurrentRelevantSchedule,
} from "@/lib/wib";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Belum login." }, { status: 401 });
  }

  const institution = await prisma.institutionSettings.findUnique({
    where: { id: "default" },
  });
  const tolerance = institution?.lateToleranceMinutes ?? 30;
  await finalizeExpiredShifts(tolerance);

  const now = new Date();
  const wib = getWibParts(now);

  const [schedules, monthAttendances, todayReports, posts, activeLeaves] =
    await Promise.all([
      prisma.schedule.findMany({
        where: {
          userId: user.id,
          date: { in: [wib.prevDateStr, wib.dateStr, wib.nextDateStr] },
        },
        include: { post: true },
      }),
      prisma.attendance.findMany({
        where: {
          userId: user.id,
          date: { startsWith: wib.monthKey },
          attendanceType: "harian",
        },
      }),
      prisma.taskReport.findMany({
        where: { userId: user.id, date: wib.dateStr },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.locationPost.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
      }),
      prisma.leaveRequest.findMany({
        where: {
          userId: user.id,
          date: { in: [wib.prevDateStr, wib.dateStr, wib.nextDateStr] },
          status: { in: ["pending", "approved"] },
        },
      }),
    ]);

  const activeWindow = pickCurrentRelevantSchedule(schedules, tolerance, now);

  const activeSchedule = activeWindow
    ? schedules.find((s) => s.date === activeWindow.shiftDate)
    : undefined;

  const activeAttendance = activeWindow
    ? await prisma.attendance.findUnique({
        where: {
          userId_date_shiftCode_attendanceType: {
            userId: user.id,
            date: activeWindow.shiftDate,
            shiftCode: activeWindow.shiftCode,
            attendanceType: "harian",
          },
        },
      })
    : null;

  const todayApel = await prisma.attendance.findFirst({
    where: {
      userId: user.id,
      date: wib.dateStr,
      attendanceType: "apel",
    },
  });

  const activeLeave = activeWindow
    ? activeLeaves.find(
        (l) =>
          l.date === activeWindow.shiftDate &&
          l.shiftCode === activeWindow.shiftCode
      ) ?? null
    : null;

  // Hitung statistik bulan berjalan
  const stats = { H: 0, T: 0, PC: 0, I: 0, S: 0, C: 0, DL: 0, A: 0, total: 0 };
  let totalLateMinutes = 0;
  for (const att of monthAttendances) {
    stats.total++;
    totalLateMinutes += att.lateMinutes;
    if (att.status === "T+PC") {
      stats.T++;
      stats.PC++;
    } else if (att.status in stats) {
      stats[att.status as keyof typeof stats]++;
    }
  }

  const targetPost = activeSchedule?.post ?? user.post ?? posts[0] ?? null;

  return NextResponse.json({
    serverTimeMs: now.getTime(),
    wib,
    user: {
      id: user.id,
      employeeId: user.employeeId,
      name: user.name,
      role: user.role,
      positionTitle: user.positionTitle,
      unitOrRegu: user.unitOrRegu,
      postName: targetPost?.name ?? "Area Instansi",
    },
    institution,
    targetGeofence: {
      name: targetPost?.name ?? institution?.name ?? "Lokasi Utama",
      lat: targetPost?.lat ?? institution?.centerLat ?? -6.1825,
      lng: targetPost?.lng ?? institution?.centerLng ?? 106.6378,
      radiusMeters: targetPost?.radiusMeters ?? institution?.radiusMeters ?? 80,
    },
    activeShift: activeWindow
      ? {
          ...activeWindow,
          shiftStartIso: activeWindow.shiftStartAt.toISOString(),
          shiftEndIso: activeWindow.shiftEndAt.toISOString(),
          checkInOpensIso: activeWindow.checkInOpensAt.toISOString(),
          onTimeUntilIso: activeWindow.onTimeUntilAt.toISOString(),
          checkOutUntilIso: activeWindow.checkOutUntilAt.toISOString(),
        }
      : null,
    activeAttendance,
    activeLeave,
    apel: {
      record: todayApel,
      windowOpen: isApelWindowOpen(now),
    },
    stats: {
      ...stats,
      totalLateMinutes,
    },
    recentReports: todayReports.map((r) => ({
      ...r,
      photos: JSON.parse(r.photosJson || "[]") as string[],
    })),
  });
}
