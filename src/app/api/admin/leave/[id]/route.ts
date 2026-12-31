import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { scheduleDriveSync } from "@/lib/gdrive";
import { ensureSqliteOptimized, prisma } from "@/lib/prisma";
import { evaluateShiftWindow } from "@/lib/wib";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureSqliteOptimized();
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const decision = body.decision === "approved" ? "approved" : "rejected";
    const adminNote = String(body.adminNote ?? "").trim();

    const [leave, institution] = await Promise.all([
      prisma.leaveRequest.findUnique({ where: { id } }),
      prisma.institutionSettings.findUnique({ where: { id: "default" } }),
    ]);

    if (!leave) {
      return NextResponse.json(
        { error: "Pengajuan tidak ditemukan." },
        { status: 404 }
      );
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

    const tolerance = institution?.lateToleranceMinutes ?? 30;
    const win = evaluateShiftWindow(
      leave.date,
      leave.shiftCode,
      tolerance,
      new Date()
    );
    const shiftEnded = Date.now() > win.shiftEndAt.getTime();

    if (decision === "approved") {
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
          status: leave.type,
          note: `Pengajuan ${leave.type} disetujui: ${leave.reason}`,
        },
        create: {
          userId: leave.userId,
          date: leave.date,
          shiftCode: leave.shiftCode,
          attendanceType: "harian",
          status: leave.type,
          note: `Pengajuan ${leave.type} disetujui: ${leave.reason}`,
        },
      });
    } else if (shiftEnded) {
      // Shift sudah berakhir dan pengajuan ditolak -> catat sebagai A (jika belum pernah check-in)
      const existingAtt = await prisma.attendance.findUnique({
        where: {
          userId_date_shiftCode_attendanceType: {
            userId: leave.userId,
            date: leave.date,
            shiftCode: leave.shiftCode,
            attendanceType: "harian",
          },
        },
      });
      if (!existingAtt || !existingAtt.checkInAt) {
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
            status: "A",
            note: `Pengajuan ditolak (${adminNote || "Tanpa keterangan"})`,
          },
          create: {
            userId: leave.userId,
            date: leave.date,
            shiftCode: leave.shiftCode,
            attendanceType: "harian",
            status: "A",
            note: `Pengajuan ditolak (${adminNote || "Tanpa keterangan"})`,
          },
        });
      }
    } else {
      // Jika shift belum berakhir dan sebelumnya sempat disetujui lalu diubah ke ditolak, hapus placeholder tanpa checkInAt
      await prisma.attendance.deleteMany({
        where: {
          userId: leave.userId,
          date: leave.date,
          shiftCode: leave.shiftCode,
          attendanceType: "harian",
          checkInAt: null,
        },
      });
    }

    scheduleDriveSync();

    return NextResponse.json({ request: updated });
  } catch (err) {
    console.error("Process leave error:", err);
    return NextResponse.json(
      { error: "Gagal memproses pengajuan." },
      { status: 500 }
    );
  }
}
