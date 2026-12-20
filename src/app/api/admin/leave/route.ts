import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || "all";
  const month = searchParams.get("month") || "";

  const whereClause: { status?: string; date?: { startsWith: string } } = {};
  if (status !== "all") whereClause.status = status;
  if (month) whereClause.date = { startsWith: month };

  const [requests, allForCounts] = await Promise.all([
    prisma.leaveRequest.findMany({
      where: whereClause,
      include: {
        user: { include: { post: true } },
        replacementUser: { select: { id: true, name: true, unitOrRegu: true } },
        reviewedBy: { select: { id: true, name: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    }),
    prisma.leaveRequest.findMany({
      select: { status: true, replacementUserId: true },
    }),
  ]);

  const counts = {
    all: allForCounts.length,
    pending: allForCounts.filter((r) => r.status === "pending").length,
    approved: allForCounts.filter((r) => r.status === "approved").length,
    rejected: allForCounts.filter((r) => r.status === "rejected").length,
    covered: allForCounts.filter((r) => r.status === "approved" && r.replacementUserId).length,
  };

  return NextResponse.json({ requests, counts });
}
