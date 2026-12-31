import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { finalizeExpiredShifts } from "@/lib/evaluator";
import { ensureSqliteOptimized, prisma } from "@/lib/prisma";
import { getWibParts } from "@/lib/wib";

export async function GET(req: Request) {
  await ensureSqliteOptimized();
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const wib = getWibParts();
  const month = searchParams.get("month") || wib.monthKey;

  const institution = await prisma.institutionSettings.findUnique({
    where: { id: "default" },
  });
  await finalizeExpiredShifts(institution?.lateToleranceMinutes ?? 30);

  const [employees, attendances, reports] = await Promise.all([
    prisma.user.findMany({
      where: { isActive: true, role: "pegawai" },
      include: { post: true },
      orderBy: { employeeId: "asc" },
    }),
    prisma.attendance.findMany({
      where: { date: { startsWith: month } },
      orderBy: { date: "asc" },
    }),
    prisma.taskReport.findMany({
      where: { date: { startsWith: month } },
      orderBy: { date: "asc" },
    }),
  ]);

  const harianByUser = new Map<string, typeof attendances>();
  const apelCountByUser = new Map<string, number>();
  for (const a of attendances) {
    if (a.attendanceType === "harian") {
      const list = harianByUser.get(a.userId);
      if (list) list.push(a);
      else harianByUser.set(a.userId, [a]);
    } else if (a.attendanceType === "apel") {
      apelCountByUser.set(a.userId, (apelCountByUser.get(a.userId) ?? 0) + 1);
    }
  }

  const reportCountByUser = new Map<string, number>();
  for (const r of reports) {
    reportCountByUser.set(r.userId, (reportCountByUser.get(r.userId) ?? 0) + 1);
  }

  const totals = {
    H: 0,
    T: 0,
    PC: 0,
    I: 0,
    S: 0,
    C: 0,
    DL: 0,
    A: 0,
    apel: 0,
    reports: 0,
  };

  const rows = employees.map((emp) => {
    const empAtt = harianByUser.get(emp.id) ?? [];
    const empApelCount = apelCountByUser.get(emp.id) ?? 0;
    const empReportCount = reportCountByUser.get(emp.id) ?? 0;

    const c = { H: 0, T: 0, PC: 0, I: 0, S: 0, C: 0, DL: 0, A: 0 };
    for (const a of empAtt) {
      if (a.status === "T+PC") {
        c.T++;
        c.PC++;
      } else if (a.status in c) {
        c[a.status as keyof typeof c]++;
      }
    }

    totals.H += c.H;
    totals.T += c.T;
    totals.PC += c.PC;
    totals.I += c.I;
    totals.S += c.S;
    totals.C += c.C;
    totals.DL += c.DL;
    totals.A += c.A;
    totals.apel += empApelCount;
    totals.reports += empReportCount;

    const totalShifts = empAtt.length;
    const positive = c.H + c.I + c.S + c.C + c.DL;
    const disciplineRate =
      totalShifts > 0 ? Number(((positive / totalShifts) * 100).toFixed(1)) : 100;

    return {
      userId: emp.id,
      employeeId: emp.employeeId,
      name: emp.name,
      positionTitle: emp.positionTitle,
      unitOrRegu: emp.unitOrRegu,
      postName: emp.post?.name ?? "Umum",
      ...c,
      apelCount: empApelCount,
      reportCount: empReportCount,
      disciplineRate,
      details: empAtt,
    };
  });

  const [y, m] = month.split("-");
  const code = institution?.npsnOrCode || "INSTANSI";
  const documentNumber = `800/144/TU-${code}/${m}/${y}`;

  return NextResponse.json({
    month,
    todayWib: wib.dateStr,
    institution,
    documentNumber,
    rows,
    totals,
  });
}
