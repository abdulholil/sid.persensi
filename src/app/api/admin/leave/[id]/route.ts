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
    const decision = body.decision === "approved" ? "approved" : "rejected";
    const adminNote = String(body.adminNote ?? "").trim();

    const leave = await prisma.leaveRequest.findUnique({ where: { id } });
    if (!leave) {
      return NextResponse.json({ error: "Pengajuan tidak ditemukan." }, { status: 404 });
    }

    const updated = await prisma.leaveRequest.update({
      where: { id },
      data: {
        status: decision,
        adminNote,
        reviewedById: user.id,
        reviewedAt: new Date(),
      },
    });

    const targetStatus = decision === "approved" ? leave.type : "A";
    await prisma.attendance.upsert({
      where: {
        userId_date_shiftCode_attendanceType: {
          userId: leave.userId,
          date: leave.date,
          shiftCode: leave.shiftCode,
          attendanceType: "harian",
        },
      },
      update: {
        status: targetStatus,
        note:
          decision === "approved"
            ? `Pengajuan ${leave.type} disetujui: ${leave.reason}`
            : `Pengajuan ditolak (${adminNote || "Tanpa keterangan"})`,
      },
      create: {
        userId: leave.userId,
        date: leave.date,
        shiftCode: leave.shiftCode,
        attendanceType: "harian",
        status: targetStatus,
        note:
          decision === "approved"
            ? `Pengajuan ${leave.type} disetujui: ${leave.reason}`
            : `Pengajuan ditolak (${adminNote || "Tanpa keterangan"})`,
      },
    });

    return NextResponse.json({ request: updated });
  } catch (err) {
    console.error("Process leave error:", err);
    return NextResponse.json(
      { error: "Gagal memproses pengajuan." },
      { status: 500 }
    );
  }
}
