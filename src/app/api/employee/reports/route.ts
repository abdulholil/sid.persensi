import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { saveBase64Upload } from "@/lib/storage";
import { getWibParts, pickCurrentRelevantSchedule } from "@/lib/wib";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Belum login." }, { status: 401 });
  }

  const now = new Date();
  const wib = getWibParts(now);
  const institution = await prisma.institutionSettings.findUnique({
    where: { id: "default" },
  });
  const tolerance = institution?.lateToleranceMinutes ?? 30;

  const [schedules, posts, reports] = await Promise.all([
    prisma.schedule.findMany({
      where: {
        userId: user.id,
        date: { in: [wib.prevDateStr, wib.dateStr, wib.nextDateStr] },
      },
    }),
    prisma.locationPost.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.taskReport.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  const activeWindow = pickCurrentRelevantSchedule(schedules, tolerance, now);

  return NextResponse.json({
    activeShift: activeWindow,
    posts,
    reports: reports.map((r) => ({
      ...r,
      photos: JSON.parse(r.photosJson || "[]") as string[],
    })),
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Belum login." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const level = body.level === "penting" ? "penting" : "biasa";
    const category = String(body.category ?? "").trim();
    const locationName = String(body.locationName ?? "").trim();
    const description = String(body.description ?? "").trim();
    const photosBase64 = Array.isArray(body.photosBase64)
      ? (body.photosBase64 as string[]).slice(0, 3)
      : [];
    const lat = body.lat != null ? Number(body.lat) : null;
    const lng = body.lng != null ? Number(body.lng) : null;

    if (!category || !locationName || description.length < 10) {
      return NextResponse.json(
        { error: "Jenis tugas, lokasi, dan uraian minimal 10 karakter wajib diisi." },
        { status: 400 }
      );
    }

    const now = new Date();
    const wib = getWibParts(now);
    const institution = await prisma.institutionSettings.findUnique({
      where: { id: "default" },
    });
    const tolerance = institution?.lateToleranceMinutes ?? 30;

    const schedules = await prisma.schedule.findMany({
      where: {
        userId: user.id,
        date: { in: [wib.prevDateStr, wib.dateStr, wib.nextDateStr] },
      },
    });
    const activeWindow = pickCurrentRelevantSchedule(schedules, tolerance, now);

    if (!activeWindow || !activeWindow.isShiftRunning) {
      return NextResponse.json(
        { error: "Laporan tugas hanya dapat dibuat saat shift tugas sedang berjalan." },
        { status: 400 }
      );
    }

    const savedPhotos = photosBase64
      .filter((p) => typeof p === "string" && p.startsWith("data:"))
      .map((p) => saveBase64Upload(p, "reports"));

    const created = await prisma.taskReport.create({
      data: {
        date: activeWindow.shiftDate,
        userId: user.id,
        shiftCode: activeWindow.shiftCode,
        level,
        category,
        locationName,
        description,
        photosJson: JSON.stringify(savedPhotos),
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
      },
    });

    return NextResponse.json(
      { report: { ...created, photos: savedPhotos } },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create report error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan laporan tugas." },
      { status: 500 }
    );
  }
}
