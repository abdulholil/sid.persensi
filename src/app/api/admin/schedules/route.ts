import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { getWibParts } from "@/lib/wib";

export async function GET(req: Request) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const wib = getWibParts();
  const month = searchParams.get("month") || wib.monthKey;

  const [employees, schedules, posts, institution] = await Promise.all([
    prisma.user.findMany({
      where: { isActive: true, role: "pegawai" },
      include: { post: true },
      orderBy: { name: "asc" },
    }),
    prisma.schedule.findMany({
      where: { date: { startsWith: month } },
      orderBy: { date: "asc" },
    }),
    prisma.locationPost.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.institutionSettings.findUnique({ where: { id: "default" } }),
  ]);

  return NextResponse.json({
    month,
    todayWib: wib.dateStr,
    employees,
    schedules,
    posts,
    institution,
  });
}

export async function PUT(req: Request) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const updates = Array.isArray(body.updates)
      ? (body.updates as Array<{
          userId: string;
          date: string;
          shiftCode: string;
          postId?: string | null;
        }>)
      : [];

    if (updates.length === 0) {
      return NextResponse.json({ updatedCount: 0 });
    }

    let updatedCount = 0;
    for (const item of updates) {
      if (!["1", "2", "3", "R", "L"].includes(item.shiftCode)) continue;
      await prisma.schedule.upsert({
        where: { userId_date: { userId: item.userId, date: item.date } },
        update: {
          shiftCode: item.shiftCode,
          postId: item.postId ?? undefined,
        },
        create: {
          userId: item.userId,
          date: item.date,
          shiftCode: item.shiftCode,
          postId: item.postId ?? null,
        },
      });
      updatedCount++;
    }

    return NextResponse.json({ updatedCount });
  } catch (err) {
    console.error("Update schedule error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan perubahan jadwal." },
      { status: 500 }
    );
  }
}
