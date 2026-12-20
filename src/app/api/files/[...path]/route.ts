import fs from "node:fs";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMimeFromFilename, resolveUploadPath } from "@/lib/storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 401 });
  }

  const { path: segments } = await context.params;
  const rel = segments.join("/");
  const fullPath = resolveUploadPath(rel);
  if (!fullPath) {
    return NextResponse.json({ error: "Berkas tidak ditemukan." }, { status: 404 });
  }

  // Logo instansi dapat dilihat semua pengguna terautentikasi; berkas sensitif hanya pemilik atau pengelola
  if (!rel.startsWith("logos/") && user.role !== "pengelola") {
    const owned =
      (await prisma.attendance.findFirst({
        where: {
          userId: user.id,
          OR: [{ checkInPhoto: rel }, { checkOutPhoto: rel }],
        },
        select: { id: true },
      })) ||
      (await prisma.leaveRequest.findFirst({
        where: { userId: user.id, attachmentUrl: rel },
        select: { id: true },
      })) ||
      (await prisma.taskReport.findFirst({
        where: { userId: user.id, photosJson: { contains: rel } },
        select: { id: true },
      }));

    if (!owned) {
      return NextResponse.json({ error: "Anda tidak berhak mengakses berkas ini." }, { status: 403 });
    }
  }

  const buf = fs.readFileSync(fullPath);
  return new NextResponse(buf, {
    headers: {
      "Content-Type": getMimeFromFilename(fullPath),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
