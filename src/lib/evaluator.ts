import { Prisma } from "@prisma/client";
import { ensureSqliteOptimized, prisma } from "./prisma";
import { evaluateShiftWindow, getWibParts } from "./wib";

const EVALUATE_COOLDOWN_MS = 3 * 60 * 1000; // 3 menit
let lastEvaluatedAt = 0;
let inFlightEvaluation: Promise<void> | null = null;

function getWibDateDaysAgo(days: number): string {
  const past = new Date(Date.now() - days * 86400 * 1000);
  return getWibParts(past).dateStr;
}

/**
 * Evaluasi otomatis jadwal yang sudah melewati batas waktu:
 * - Sudah absen masuk tapi belum pulang sampai jendela pulang berakhir -> PC (atau T+PC)
 * - Belum absen dan tidak punya pengajuan disetujui/menunggu -> A (Alpa)
 *
 * Menggunakan throttle 3 menit + transaksi batch agar tidak memperlambat setiap request.
 */
export async function finalizeExpiredShifts(
  lateToleranceMinutes = 30,
  force = false
) {
  const nowMs = Date.now();
  if (!force && nowMs - lastEvaluatedAt < EVALUATE_COOLDOWN_MS) {
    return;
  }

  if (inFlightEvaluation) {
    return inFlightEvaluation;
  }

  inFlightEvaluation = (async () => {
    try {
      await ensureSqliteOptimized();
      const now = new Date();
      const wib = getWibParts(now);
      const minDateStr = getWibDateDaysAgo(14);

      const schedules = await prisma.schedule.findMany({
        where: {
          date: { gte: minDateStr, lte: wib.dateStr },
          shiftCode: { not: "L" },
        },
        orderBy: { date: "desc" },
        take: 300,
      });

      if (schedules.length === 0) {
        lastEvaluatedAt = Date.now();
        return;
      }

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

      const ops: Prisma.PrismaPromise<unknown>[] = [];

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
          ops.push(
            prisma.attendance.update({
              where: { id: existingAtt.id },
              data: {
                status: nextStatus,
                note: existingAtt.note
                  ? `${existingAtt.note} | Lupa absen pulang (otomatis)`
                  : "Lupa absen pulang hingga batas jendela berakhir",
              },
            })
          );
          continue;
        }

        // 2. Belum absen sama sekali dan shift telah selesai
        if (!existingAtt && now.getTime() > win.shiftEndAt.getTime()) {
          if (leave && leave.status === "approved") {
            ops.push(
              prisma.attendance.upsert({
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
              })
            );
          } else if (!leave || leave.status === "rejected") {
            ops.push(
              prisma.attendance.upsert({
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
              })
            );
          }
        }
      }

      if (ops.length > 0) {
        await prisma.$transaction(ops);
      }
      lastEvaluatedAt = Date.now();
    } finally {
      inFlightEvaluation = null;
    }
  })();

  return inFlightEvaluation;
}
