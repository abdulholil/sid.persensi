import { prisma } from "./prisma";
import { evaluateShiftWindow, getWibParts } from "./wib";

/**
 * Evaluasi otomatis jadwal yang sudah melewati batas waktu:
 * - Sudah absen masuk tapi belum pulang sampai jendela pulang berakhir -> PC (atau T+PC)
 * - Belum absen dan tidak punya pengajuan disetujui/menunggu -> A (Alpa)
 */
export async function finalizeExpiredShifts(lateToleranceMinutes = 30) {
  const now = new Date();
  const wib = getWibParts(now);

  // Periksa jadwal dalam 14 hari terakhir hingga hari ini
  const schedules = await prisma.schedule.findMany({
    where: {
      date: { lte: wib.dateStr },
      shiftCode: { not: "L" },
    },
    orderBy: { date: "desc" },
    take: 250,
  });

  if (schedules.length === 0) return;

  const userIds = Array.from(new Set(schedules.map((s) => s.userId)));
  const dates = Array.from(new Set(schedules.map((s) => s.date)));

  const [attendances, leaves] = await Promise.all([
    prisma.attendance.findMany({
      where: {
        userId: { in: userIds },
        date: { in: dates },
        attendanceType: "harian",
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        userId: { in: userIds },
        date: { in: dates },
      },
    }),
  ]);

  const attMap = new Map(
    attendances.map((a) => [`${a.userId}:${a.date}:${a.shiftCode}`, a])
  );
  const leaveMap = new Map(
    leaves.map((l) => [`${l.userId}:${l.date}:${l.shiftCode}`, l])
  );

  for (const sched of schedules) {
    const win = evaluateShiftWindow(
      sched.date,
      sched.shiftCode,
      lateToleranceMinutes,
      now
    );

    const key = `${sched.userId}:${sched.date}:${sched.shiftCode}`;
    const existingAtt = attMap.get(key);
    const leave = leaveMap.get(key);

    // 1. Sudah absen masuk tapi belum absen pulang dan melewati batas checkout
    if (
      existingAtt &&
      existingAtt.checkInAt &&
      !existingAtt.checkOutAt &&
      now.getTime() > win.checkOutUntilAt.getTime() &&
      ["H", "T"].includes(existingAtt.status)
    ) {
      const nextStatus = existingAtt.status === "T" ? "T+PC" : "PC";
      await prisma.attendance.update({
        where: { id: existingAtt.id },
        data: {
          status: nextStatus,
          note: existingAtt.note
            ? `${existingAtt.note} | Lupa absen pulang (otomatis)`
            : "Lupa absen pulang hingga batas jendela berakhir",
        },
      });
      continue;
    }

    // 2. Belum absen sama sekali dan shift telah selesai
    if (!existingAtt && now.getTime() > win.shiftEndAt.getTime()) {
      if (leave && leave.status === "approved") {
        await prisma.attendance.upsert({
          where: {
            userId_date_shiftCode_attendanceType: {
              userId: sched.userId,
              date: sched.date,
              shiftCode: sched.shiftCode,
              attendanceType: "harian",
            },
          },
          update: { status: leave.type },
          create: {
            userId: sched.userId,
            date: sched.date,
            shiftCode: sched.shiftCode,
            attendanceType: "harian",
            status: leave.type,
            note: `Pengajuan ${leave.type} disetujui`,
          },
        });
      } else if (!leave || leave.status === "rejected") {
        await prisma.attendance.upsert({
          where: {
            userId_date_shiftCode_attendanceType: {
              userId: sched.userId,
              date: sched.date,
              shiftCode: sched.shiftCode,
              attendanceType: "harian",
            },
          },
          update: {},
          create: {
            userId: sched.userId,
            date: sched.date,
            shiftCode: sched.shiftCode,
            attendanceType: "harian",
            status: "A",
            note: "Tidak melakukan presensi hingga akhir shift",
          },
        });
      }
    }
  }
}
