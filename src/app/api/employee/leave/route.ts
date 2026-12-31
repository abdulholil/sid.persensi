import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { scheduleDriveSync } from "@/lib/gdrive";
import { ensureSqliteOptimized, prisma } from "@/lib/prisma";
import { saveBase64Upload } from "@/lib/storage";
import { evaluateShiftWindow, getWibParts } from "@/lib/wib";

export async function GET() {
  await ensureSqliteOptimized();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Belum login." }, { status: 401 });
  }

  const wib = getWibParts();
  const [requests, upcomingSchedules, colleagues] = await Promise.all([
    prisma.leaveRequest.findMany({
      where: { userId: user.id },
      include: {
        replacementUser: { select: { id: true, name: true, unitOrRegu: true } },
        reviewedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.schedule.findMany({
      where: {
        userId: user.id,
        date: { gte: wib.dateStr },
        shiftCode: { not: "L" },
      },
      orderBy: { date: "asc" },
      take: 14,
    }),
    prisma.user.findMany({
      where: {
        isActive: true,
        role: "pegawai",
        id: { not: user.id },
      },
      select: { id: true, name: true, unitOrRegu: true, positionTitle: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({
    requests,
    eligibleShifts: upcomingSchedules,
    colleagues,
  });
}

export async function POST(req: Request) {
  await ensureSqliteOptimized();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Belum login." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const date = String(body.date ?? "");
    const shiftCode = String(body.shiftCode ?? "");
    const type = String(body.type ?? "");
    const reason = String(body.reason ?? "").trim();
    const replacementUserId = body.replacementUserId
      ? String(body.replacementUserId)
      : null;
    const attachmentBase64 =
      typeof body.attachmentBase64 === "string" ? body.attachmentBase64 : "";

    if (!date || !shiftCode || !["I", "S", "C", "DL"].includes(type)) {
      return NextResponse.json(
        {
          error:
            "Tanggal, shift, dan jenis pengajuan (Izin/Sakit/Cuti/Dinas Luar) wajib diisi.",
        },
        { status: 400 }
      );
    }

    if (reason.length < 5) {
      return NextResponse.json(
        { error: "Tuliskan alasan atau keterangan pengajuan minimal 5 karakter." },
        { status: 400 }
      );
    }

    if (replacementUserId === user.id) {
      return NextResponse.json(
        { error: "Tidak dapat memilih diri sendiri sebagai rekan pengganti." },
        { status: 400 }
      );
    }

    const [institution, sched, existingAtt, existingPending, replacementExists] =
      await Promise.all([
        prisma.institutionSettings.findUnique({ where: { id: "default" } }),
        prisma.schedule.findUnique({
          where: { userId_date: { userId: user.id, date } },
        }),
        prisma.attendance.findUnique({
          where: {
            userId_date_shiftCode_attendanceType: {
              userId: user.id,
              date,
              shiftCode,
              attendanceType: "harian",
            },
          },
        }),
        prisma.leaveRequest.findFirst({
          where: {
            userId: user.id,
            date,
            shiftCode,
            status: { in: ["pending", "approved"] },
          },
        }),
        replacementUserId
          ? prisma.user.findFirst({
              where: { id: replacementUserId, isActive: true },
              select: { id: true },
            })
          : Promise.resolve(null),
      ]);

    if (!sched || sched.shiftCode === "L" || sched.shiftCode !== shiftCode) {
      return NextResponse.json(
        { error: "Pengajuan hanya berlaku untuk shift terjadwal Anda." },
        { status: 400 }
      );
    }

    if (replacementUserId && !replacementExists) {
      return NextResponse.json(
        { error: "Rekan pengganti tidak ditemukan atau tidak aktif." },
        { status: 400 }
      );
    }

    const tolerance = institution?.lateToleranceMinutes ?? 30;
    const win = evaluateShiftWindow(date, shiftCode, tolerance, new Date());
    if (Date.now() > win.shiftEndAt.getTime()) {
      return NextResponse.json(
        { error: "Shift pada tanggal tersebut sudah berakhir." },
        { status: 400 }
      );
    }

    if (existingAtt && existingAtt.checkInAt) {
      return NextResponse.json(
        { error: "Anda sudah melakukan presensi pada shift ini." },
        { status: 400 }
      );
    }

    if (existingPending) {
      return NextResponse.json(
        { error: "Sudah terdapat pengajuan aktif untuk tanggal dan shift tersebut." },
        { status: 409 }
      );
    }

    const attachmentUrl = attachmentBase64
      ? saveBase64Upload(attachmentBase64, "leaves")
      : null;

    const created = await prisma.leaveRequest.create({
      data: {
        date,
        userId: user.id,
        shiftCode,
        type,
        reason,
        attachmentUrl,
        replacementUserId: replacementUserId || null,
        status: "pending",
      },
    });

    scheduleDriveSync();

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    console.error("Create leave error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengirim pengajuan." },
      { status: 500 }
    );
  }
}
