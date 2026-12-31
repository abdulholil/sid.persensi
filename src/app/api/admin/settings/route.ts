import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { scheduleDriveSync } from "@/lib/gdrive";
import { ensureSqliteOptimized, prisma } from "@/lib/prisma";
import { saveBase64Upload } from "@/lib/storage";

export async function GET() {
  await ensureSqliteOptimized();
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const [institution, posts] = await Promise.all([
    prisma.institutionSettings.findUnique({ where: { id: "default" } }),
    prisma.locationPost.findMany({ orderBy: { name: "asc" } }),
  ]);

  return NextResponse.json({ institution, posts });
}

export async function PUT(req: Request) {
  await ensureSqliteOptimized();
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const inst = body.institution ?? {};

    let logoUrl: string | undefined;
    if (typeof inst.logoBase64 === "string" && inst.logoBase64.startsWith("data:")) {
      logoUrl = saveBase64Upload(inst.logoBase64, "logos");
    }

    const commonData = {
      name: String(inst.name ?? "SMK Negeri 3 Tangerang"),
      parentAgency: String(inst.parentAgency ?? "PEMERINTAH PROVINSI BANTEN"),
      departmentName: String(
        inst.departmentName ?? "DINAS PENDIDIKAN DAN KEBUDAYAAN"
      ),
      npsnOrCode: String(inst.npsnOrCode ?? ""),
      address: String(inst.address ?? ""),
      phone: String(inst.phone ?? ""),
      email: String(inst.email ?? ""),
      ...(logoUrl ? { logoUrl } : {}),
      headName: String(inst.headName ?? ""),
      headNip: String(inst.headNip ?? ""),
      managerName: String(inst.managerName ?? ""),
      managerNip: String(inst.managerNip ?? ""),
      signatureCity: String(inst.signatureCity ?? "Tangerang"),
      centerLat: Number(inst.centerLat ?? -6.1825),
      centerLng: Number(inst.centerLng ?? 106.6378),
      radiusMeters: Math.max(15, Number(inst.radiusMeters ?? 80)),
      lateToleranceMinutes: Math.max(
        0,
        Number(inst.lateToleranceMinutes ?? 30)
      ),
      requireSelfie: Boolean(inst.requireSelfie ?? true),
      requireGps: Boolean(inst.requireGps ?? true),
      blockMockGps: Boolean(inst.blockMockGps ?? true),
      workMode: ["shift_3", "regular_asn", "hybrid"].includes(inst.workMode)
        ? inst.workMode
        : "hybrid",
    };

    const updatedInstitution = await prisma.institutionSettings.upsert({
      where: { id: "default" },
      update: commonData,
      create: {
        id: "default",
        ...commonData,
      },
    });

    if (Array.isArray(body.posts)) {
      const postOps = [];
      for (const p of body.posts) {
        const postName = String(p.name ?? "").trim();
        if (!postName) continue;

        if (p.id) {
          postOps.push(
            prisma.locationPost.update({
              where: { id: String(p.id) },
              data: {
                name: postName,
                description: String(p.description ?? ""),
                lat: Number(p.lat ?? updatedInstitution.centerLat),
                lng: Number(p.lng ?? updatedInstitution.centerLng),
                radiusMeters: Math.max(
                  15,
                  Number(p.radiusMeters ?? updatedInstitution.radiusMeters)
                ),
                isActive: p.isActive !== false,
              },
            })
          );
        } else {
          postOps.push(
            prisma.locationPost.create({
              data: {
                name: postName,
                description: String(p.description ?? ""),
                lat: Number(p.lat ?? updatedInstitution.centerLat),
                lng: Number(p.lng ?? updatedInstitution.centerLng),
                radiusMeters: Math.max(
                  15,
                  Number(p.radiusMeters ?? updatedInstitution.radiusMeters)
                ),
                isActive: p.isActive !== false,
              },
            })
          );
        }
      }
      if (postOps.length > 0) {
        await prisma.$transaction(postOps);
      }
    }

    scheduleDriveSync();

    const posts = await prisma.locationPost.findMany({ orderBy: { name: "asc" } });
    return NextResponse.json({ institution: updatedInstitution, posts });
  } catch (err) {
    console.error("Update settings error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan instansi." },
      { status: 500 }
    );
  }
}
