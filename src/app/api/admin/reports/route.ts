import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date") || "";
  const userId = searchParams.get("userId") || "";
  const level = searchParams.get("level") || "";

  const whereClause: { date?: string; userId?: string; level?: string } = {};
  if (date) whereClause.date = date;
  if (userId) whereClause.userId = userId;
  if (level === "biasa" || level === "penting") whereClause.level = level;

  const [reports, employees] = await Promise.all([
    prisma.taskReport.findMany({
      where: whereClause,
      include: {
        user: { select: { id: true, name: true, employeeId: true, unitOrRegu: true } },
        reviewedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.user.findMany({
      where: { isActive: true, role: "pegawai" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({
    reports: reports.map((r) => ({
      ...r,
      photos: JSON.parse(r.photosJson || "[]") as string[],
    })),
    employees,
  });
}
