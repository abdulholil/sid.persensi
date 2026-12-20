export interface WibParts {
  dateStr: string;
  prevDateStr: string;
  nextDateStr: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  totalMinutes: number;
  formattedTime: string;
  formattedDate: string;
  monthKey: string;
}

const HARI_ID = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const BULAN_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatYmd(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** Konversi waktu ke zona WIB (Asia/Jakarta, UTC+7). */
export function getWibParts(now: Date = new Date()): WibParts {
  const wibMs = now.getTime() + 7 * 60 * 60 * 1000;
  const d = new Date(wibMs);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  const second = d.getUTCSeconds();

  const prev = new Date(wibMs - 24 * 60 * 60 * 1000);
  const next = new Date(wibMs + 24 * 60 * 60 * 1000);
  const dayName = HARI_ID[d.getUTCDay()];
  const monthName = BULAN_ID[month - 1];

  return {
    dateStr: formatYmd(d),
    prevDateStr: formatYmd(prev),
    nextDateStr: formatYmd(next),
    year,
    month,
    day,
    hour,
    minute,
    second,
    totalMinutes: hour * 60 + minute,
    formattedTime: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
    formattedDate: `${dayName}, ${day} ${monthName} ${year}`,
    monthKey: `${year}-${pad2(month)}`,
  };
}

export function formatIndonesianDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  const utc = new Date(Date.UTC(y, m - 1, d));
  return `${HARI_ID[utc.getUTCDay()]}, ${d} ${BULAN_ID[m - 1]} ${y}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  return `${BULAN_ID[m - 1]} ${y}`;
}

export function formatWibTimeShort(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const dt = typeof date === "string" ? new Date(date) : date;
  const parts = getWibParts(dt);
  return `${pad2(parts.hour)}:${pad2(parts.minute)} WIB`;
}

export interface ShiftDefinition {
  code: "1" | "2" | "3" | "R" | "L";
  label: string;
  shortLabel: string;
  timeRange: string;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  openBeforeMinutes: number;
  crossesMidnight: boolean;
}

export const SHIFT_DEFINITIONS: Record<string, ShiftDefinition> = {
  "1": {
    code: "1",
    label: "Shift 1 — Pagi",
    shortLabel: "Shift 1 Pagi",
    timeRange: "08:00 – 16:00 WIB",
    startHour: 8,
    startMinute: 0,
    endHour: 16,
    endMinute: 0,
    openBeforeMinutes: 120, // dibuka 06:00
    crossesMidnight: false,
  },
  "2": {
    code: "2",
    label: "Shift 2 — Sore",
    shortLabel: "Shift 2 Sore",
    timeRange: "16:00 – 00:00 WIB",
    startHour: 16,
    startMinute: 0,
    endHour: 24,
    endMinute: 0,
    openBeforeMinutes: 120, // dibuka 14:00
    crossesMidnight: true,
  },
  "3": {
    code: "3",
    label: "Shift 3 — Malam",
    shortLabel: "Shift 3 Malam",
    timeRange: "00:00 – 08:00 WIB",
    startHour: 0,
    startMinute: 0,
    endHour: 8,
    endMinute: 0,
    openBeforeMinutes: 120, // dibuka 22:00 malam sebelumnya
    crossesMidnight: false,
  },
  R: {
    code: "R",
    label: "Reguler — Jam Kerja ASN",
    shortLabel: "Reguler ASN",
    timeRange: "07:30 – 16:00 WIB",
    startHour: 7,
    startMinute: 30,
    endHour: 16,
    endMinute: 0,
    openBeforeMinutes: 90, // dibuka 06:00
    crossesMidnight: false,
  },
  L: {
    code: "L",
    label: "Lepas Piket / Libur",
    shortLabel: "Libur",
    timeRange: "Bebas Tugas",
    startHour: 0,
    startMinute: 0,
    endHour: 0,
    endMinute: 0,
    openBeforeMinutes: 0,
    crossesMidnight: false,
  },
};

/** Hitung timestamp UTC dari tanggal YYYY-MM-DD dan menit WIB sejak 00:00. */
export function wibDateMinuteToDate(ymd: string, minutesSinceMidnight: number): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d, 0, 0, 0) - 7 * 60 * 60 * 1000;
  return new Date(utcMidnight + minutesSinceMidnight * 60 * 1000);
}

export interface EvaluatedShiftWindow {
  shiftDate: string;
  shiftCode: "1" | "2" | "3" | "R" | "L";
  definition: ShiftDefinition;
  shiftStartAt: Date;
  shiftEndAt: Date;
  checkInOpensAt: Date;
  onTimeUntilAt: Date;
  checkOutUntilAt: Date;
  canCheckIn: boolean;
  isShiftRunning: boolean;
  isLateNow: boolean;
  lateMinutesIfNow: number;
  isEarlyCheckOutIfNow: boolean;
  lockReason: string | null;
}

/**
 * Evaluasi jendela shift untuk tanggal `shiftDate` dan `shiftCode` terhadap `now`.
 * Menangani Shift 3 (buka 22:00 D-1) dan Shift 2 (selesai 00:00 D+1).
 */
export function evaluateShiftWindow(
  shiftDate: string,
  shiftCode: string,
  lateToleranceMinutes: number,
  now: Date = new Date()
): EvaluatedShiftWindow {
  const def = SHIFT_DEFINITIONS[shiftCode] ?? SHIFT_DEFINITIONS.L;
  if (def.code === "L") {
    return {
      shiftDate,
      shiftCode: "L",
      definition: def,
      shiftStartAt: now,
      shiftEndAt: now,
      checkInOpensAt: now,
      onTimeUntilAt: now,
      checkOutUntilAt: now,
      canCheckIn: false,
      isShiftRunning: false,
      isLateNow: false,
      lateMinutesIfNow: 0,
      isEarlyCheckOutIfNow: false,
      lockReason: "Hari ini dijadwalkan Lepas Piket / Libur.",
    };
  }

  const startMin = def.startHour * 60 + def.startMinute;
  const endMin = def.endHour * 60 + def.endMinute;
  const shiftStartAt = wibDateMinuteToDate(shiftDate, startMin);
  const shiftEndAt = wibDateMinuteToDate(shiftDate, endMin);
  const checkInOpensAt = new Date(
    shiftStartAt.getTime() - def.openBeforeMinutes * 60 * 1000
  );
  const onTimeUntilAt = new Date(
    shiftStartAt.getTime() + lateToleranceMinutes * 60 * 1000
  );
  const checkOutUntilAt = new Date(shiftEndAt.getTime() + 90 * 60 * 1000);

  const nowMs = now.getTime();
  const canCheckIn = nowMs >= checkInOpensAt.getTime() && nowMs <= shiftEndAt.getTime();
  const isShiftRunning = nowMs >= checkInOpensAt.getTime() && nowMs <= checkOutUntilAt.getTime();
  const isLateNow = nowMs > onTimeUntilAt.getTime();
  const lateMinutesIfNow = isLateNow
    ? Math.max(1, Math.ceil((nowMs - onTimeUntilAt.getTime()) / 60000))
    : 0;
  const isEarlyCheckOutIfNow = nowMs < shiftEndAt.getTime();

  let lockReason: string | null = null;
  if (nowMs < checkInOpensAt.getTime()) {
    lockReason = `Tombol presensi dibuka pukul ${formatWibTimeShort(checkInOpensAt)}`;
  } else if (nowMs > shiftEndAt.getTime()) {
    lockReason = `Jendela shift telah berakhir pukul ${formatWibTimeShort(shiftEndAt)}`;
  }

  return {
    shiftDate,
    shiftCode: def.code,
    definition: def,
    shiftStartAt,
    shiftEndAt,
    checkInOpensAt,
    onTimeUntilAt,
    checkOutUntilAt,
    canCheckIn,
    isShiftRunning,
    isLateNow,
    lateMinutesIfNow,
    isEarlyCheckOutIfNow,
    lockReason,
  };
}

/**
 * Tentukan shift yang paling relevan untuk ditampilkan pada Beranda saat ini:
 * 1) Shift 2 kemarin yang masih dalam jendela pulang (00:00–01:30 WIB)
 * 2) Shift 3 besok yang jendela masuknya sudah dibuka malam ini (22:00–23:59 WIB)
 * 3) Jadwal hari ini (atau fallback shift reguler bila hari kerja)
 */
export function pickCurrentRelevantSchedule(
  schedules: Array<{ date: string; shiftCode: string; postId?: string | null }>,
  lateToleranceMinutes: number,
  now: Date = new Date()
): EvaluatedShiftWindow | null {
  const wib = getWibParts(now);
  const byDate = new Map(schedules.map((s) => [s.date, s]));

  // Cek Shift 2 kemarin jika masih di jendela pulang dini hari
  const yesterday = byDate.get(wib.prevDateStr);
  if (yesterday && yesterday.shiftCode === "2") {
    const winPrev = evaluateShiftWindow(
      yesterday.date,
      yesterday.shiftCode,
      lateToleranceMinutes,
      now
    );
    if (now.getTime() <= winPrev.checkOutUntilAt.getTime()) {
      return winPrev;
    }
  }

  // Cek Shift 3 hari ini atau besok bila sudah masuk 22:00
  const tomorrow = byDate.get(wib.nextDateStr);
  if (tomorrow && tomorrow.shiftCode === "3") {
    const winNext = evaluateShiftWindow(
      tomorrow.date,
      tomorrow.shiftCode,
      lateToleranceMinutes,
      now
    );
    if (now.getTime() >= winNext.checkInOpensAt.getTime()) {
      return winNext;
    }
  }

  const today = byDate.get(wib.dateStr);
  if (today) {
    return evaluateShiftWindow(today.date, today.shiftCode, lateToleranceMinutes, now);
  }

  return null;
}

/** Jendela Presensi Apel Pagi (SIMASTEN): 06:00 - 09:30 WIB. */
export function isApelWindowOpen(now: Date = new Date()): boolean {
  const wib = getWibParts(now);
  return wib.totalMinutes >= 6 * 60 && wib.totalMinutes <= 9 * 60 + 30;
}
