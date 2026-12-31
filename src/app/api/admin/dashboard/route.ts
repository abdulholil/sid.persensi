import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { finalizeExpiredShifts } from "@/lib/evaluator";
import { ensureSqliteOptimized, prisma } from "@/lib/prisma";
import { evaluateShiftWindow, getWibParts } from "@/lib/wib";

export async function GET(req: Request) {
  await ensureSqliteOptimized();
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  const { searchParams } = new URL(req.url);
  const now = new Date();
  const wib = getWibParts(now);
  const month = searchParams.get("month") || wib.monthKey;

  const institution = await prisma.institutionSettings.findUnique({
    where: { id: "default" },
  });
  await finalizeExpiredShifts(institution?.lateToleranceMinutes ?? 30);

  const windowDates = [wib.prevDateStr, wib.dateStr, wib.nextDateStr];

  const [
    employees,
    posts,
    windowSchedules,
    windowAttendances,
    monthAttendances,
    monthReports,
    pendingLeaves,
    pendingLeavesCount,
    recentReports,
  ] = await Promise.all([
    prisma.user.findMany({
      where: { isActive: true, role: "pegawai" },
      include: { post: true },
      orderBy: { name: "asc" },
    }),
    prisma.locationPost.findMany({ where: { isActive: true } }),
    prisma.schedule.findMany({
      where: { date: { in: windowDates } },
      include: { user: { include: { post: true } }, post: true },
    }),
    prisma.attendance.findMany({
      where: { date: { in: windowDates }, attendanceType: "harian" },
      include: { user: true },
    }),
    prisma.attendance.findMany({
      where: { date: { startsWith: month }, attendanceType: "harian" },
    }),
    prisma.taskReport.findMany({
      where: { date: { startsWith: month } },
    }),
    prisma.leaveRequest.findMany({
      where: { status: "pending" },
      include: {
        user: { include: { post: true } },
        replacementUser: { select: { id: true, name: true, unitOrRegu: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.leaveRequest.count({ where: { status: "pending" } }),
    prisma.taskReport.findMany({
      include: { user: { include: { post: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  // Kunci berdasarkan userId:date:shiftCode agar shift lintas tengah malam akurat
  const windowAttMap = new Map(
    windowAttendances.map((a) => [`${a.userId}:${a.date}:${a.shiftCode}`, a])
  );

  const activePersonnel: Array<{
    userId: string;
    name: string;
    employeeId: string;
    postName: string;
    shiftCode: string;
    status: string;
    checkInAt: Date | null;
    distanceM: number | null;
  }> = [];

  let waitingShiftCount = 0;
  for (const sched of windowSchedules) {
    if (sched.shiftCode === "L" || !sched.user.isActive) continue;
    const win = evaluateShiftWindow(
      sched.date,
      sched.shiftCode,
      institution?.lateToleranceMinutes ?? 30,
      now
    );
    if (!win.isShiftRunning) continue;

    const att = windowAttMap.get(`${sched.userId}:${sched.date}:${sched.shiftCode}`);
    if (att && att.checkInAt && !att.checkOutAt) {
      activePersonnel.push({
        userId: sched.userId,
        name: sched.user.name,
        employeeId: sched.user.employeeId,
        postName: sched.post?.name ?? sched.user.post?.name ?? "Pos Utama",
        shiftCode: sched.shiftCode,
        status: att.status,
        checkInAt: att.checkInAt,
        distanceM: att.checkInDistanceM,
      });
    } else if (!att) {
      waitingShiftCount++;
    }
  }

  const todayAttendances = windowAttendances.filter((a) => a.date === wib.dateStr);
  const todayH = todayAttendances.filter((a) => a.status === "H").length;
  const todayT = todayAttendances.filter((a) => a.status.includes("T")).length;
  const unreviewedUrgentReports = monthReports.filter(
    (r) => r.level === "penting" && !r.reviewedAt
  ).length;

  // Kelompokkan attendance per user dalam O(M) alih-alih O(N*M)
  const attByUser = new Map<string, typeof monthAttendances>();
  for (const a of monthAttendances) {
    const list = attByUser.get(a.userId);
    if (list) list.push(a);
    else attByUser.set(a.userId, [a]);
  }

  // Grafik 1: Distribusi per pegawai bulan terpilih
  const perEmployee = employees.map((emp) => {
    const rows = attByUser.get(emp.id) ?? [];
    const counts = { H: 0, T: 0, PC: 0, I: 0, S: 0, C: 0, DL: 0, A: 0 };
    for (const r of rows) {
      if (r.status === "T+PC") {
        counts.T++;
        counts.PC++;
      } else if (r.status in counts) {
        counts[r.status as keyof typeof counts]++;
      }
    }
    return {
      userId: emp.id,
      name: emp.name,
      employeeId: emp.employeeId,
      ...counts,
      total: rows.length,
    };
  });

  // Grafik 2: Komposisi status (Donat)
  const breakdown = { H: 0, T: 0, PC: 0, I: 0, S: 0, C: 0, DL: 0, A: 0 };
  for (const a of monthAttendances) {
    if (a.status === "T+PC") {
      breakdown.T++;
      breakdown.PC++;
    } else if (a.status in breakdown) {
      breakdown[a.status as keyof typeof breakdown]++;
    }
  }
  const totalMonthRecords = Object.values(breakdown).reduce((s, v) => s + v, 0);
  const disciplineIndex =
    totalMonthRecords > 0
      ? Number(
          (
            ((breakdown.H + breakdown.I + breakdown.S + breakdown.C + breakdown.DL) /
              totalMonthRecords) *
            100
          ).toFixed(1)
        )
      : 100;

  // Grafik 3: Tren harian
  const dailyMap = new Map<
    string,
    { date: string; hadir: number; terlambat: number; absen: number }
  >();
  for (const a of monthAttendances) {
    const cur = dailyMap.get(a.date) ?? {
      date: a.date,
      hadir: 0,
      terlambat: 0,
      absen: 0,
    };
    if (a.status === "H") cur.hadir++;
    else if (a.status.includes("T")) cur.terlambat++;
    else if (a.status === "A") cur.absen++;
    dailyMap.set(a.date, cur);
  }
  const dailyTrend = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // Grafik 4: Kategori laporan
  const catMap = new Map<string, number>();
  for (const r of monthReports) {
    catMap.set(r.category, (catMap.get(r.category) ?? 0) + 1);
  }
  const reportCategories = Array.from(catMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  return NextResponse.json({
    serverTimeMs: now.getTime(),
    month,
    wib,
    currentUser: {
      name: user.name,
      employeeId: user.employeeId,
      mustChangePassword: user.mustChangePassword,
    },
    institution,
    kpis: {
      onDutyCount: activePersonnel.length,
      totalPosts: posts.length,
      todayHadir: todayH,
      todayTerlambat: todayT,
      waitingShift: waitingShiftCount,
      pendingLeavesCount,
      urgentReportsCount: unreviewedUrgentReports,
    },
    activePersonnel,
    perEmployee,
    breakdown,
    disciplineIndex,
    totalMonthRecords,
    dailyTrend,
    reportCategories,
    totalMonthReports: monthReports.length,
    pendingLeaves,
    recentReports: recentReports.map((r) => ({
      ...r,
      photos: JSON.parse(r.photosJson || "[]") as string[],
    })),
  });
}
