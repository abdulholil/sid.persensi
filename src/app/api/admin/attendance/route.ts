import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { getWibParts } from "@/lib/wib";

export async function GET(req: Request) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const wib = getWibParts();
  const date = searchParams.get("date") || wib.dateStr;
  const type = searchParams.get("type") || "all";

  const whereClause: { date: string; attendanceType?: string } = { date };
  if (type === "harian" || type === "apel") {
    whereClause.attendanceType = type;
  }

  const [records, schedules] = await Promise.all([
    prisma.attendance.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            employeeId: true,
            name: true,
            unitOrRegu: true,
            positionTitle: true,
            post: { select: { name: true } },
          },
        },
      },
      orderBy: [{ attendanceType: "asc" }, { checkInAt: "desc" }],
    }),
    prisma.schedule.findMany({
      where: { date, shiftCode: { not: "L" } },
      include: {
        user: {
          select: {
            id: true,
            employeeId: true,
            name: true,
            unitOrRegu: true,
            post: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  return NextResponse.json({
    date,
    records,
    scheduledCount: schedules.length,
    schedules,
  });
}
