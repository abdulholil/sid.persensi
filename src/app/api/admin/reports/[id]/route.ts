import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const adminNote = String(body.adminNote ?? "").trim();

    const updated = await prisma.taskReport.update({
      where: { id },
      data: {
        adminNote,
        reviewedById: user.id,
        reviewedAt: new Date(),
      },
    });

    return NextResponse.json({ report: updated });
  } catch (err) {
    console.error("Review report error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan catatan laporan." },
      { status: 500 }
    );
  }
}
