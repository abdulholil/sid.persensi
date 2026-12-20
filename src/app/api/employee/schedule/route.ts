import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWibParts } from "@/lib/wib";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Belum login." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const wib = getWibParts();
  const month = searchParams.get("month") || wib.monthKey;

  const [schedules, attendances] = await Promise.all([
    prisma.schedule.findMany({
      where: { userId: user.id, date: { startsWith: month } },
      include: { post: true },
      orderBy: { date: "desc" },
    }),
    prisma.attendance.findMany({
      where: { userId: user.id, date: { startsWith: month } },
      orderBy: { date: "desc" },
    }),
  ]);

  const counts = { "1": 0, "2": 0, "3": 0, R: 0, L: 0 };
  for (const s of schedules) {
    if (s.shiftCode in counts) {
      counts[s.shiftCode as keyof typeof counts]++;
    }
  }

  return NextResponse.json({
    month,
    todayWib: wib.dateStr,
    schedules,
    attendances,
    counts,
  });
}
