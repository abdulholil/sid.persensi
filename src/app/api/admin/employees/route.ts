import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { hashPassword } from "@/lib/auth";
import { scheduleDriveSync } from "@/lib/gdrive";
import { ensureSqliteOptimized, prisma } from "@/lib/prisma";

export async function GET() {
  await ensureSqliteOptimized();
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const [employees, posts] = await Promise.all([
    prisma.user.findMany({
      include: { post: true },
      orderBy: [{ role: "desc" }, { employeeId: "asc" }],
    }),
    prisma.locationPost.findMany({ orderBy: { name: "asc" } }),
  ]);

  return NextResponse.json({
    employees: employees.map((e) => ({
      id: e.id,
      employeeId: e.employeeId,
      name: e.name,
      role: e.role,
      positionTitle: e.positionTitle,
      unitOrRegu: e.unitOrRegu,
      postId: e.postId,
      postName: e.post?.name ?? null,
      phone: e.phone,
      isActive: e.isActive,
      mustChangePassword: e.mustChangePassword,
    })),
    posts,
  });
}

export async function POST(req: Request) {
  await ensureSqliteOptimized();
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const employeeId = String(body.employeeId ?? "").trim();
    const name = String(body.name ?? "").trim();
    const role = body.role === "pengelola" ? "pengelola" : "pegawai";
    const positionTitle = String(body.positionTitle ?? "Petugas / Pegawai").trim();
    const unitOrRegu = String(body.unitOrRegu ?? "Regu A").trim();
    const postId = body.postId ? String(body.postId) : null;
    const phone = String(body.phone ?? "").trim();
    const tempPassword = String(body.tempPassword ?? "123456");

    if (!employeeId || !name || tempPassword.length < 6) {
      return NextResponse.json(
        {
          error:
            "NIP/ID, nama lengkap, dan password awal (min 6 karakter) wajib diisi.",
        },
        { status: 400 }
      );
    }

    const exists = await prisma.user.findUnique({ where: { employeeId } });
    if (exists) {
      return NextResponse.json(
        { error: `NIP/ID ${employeeId} sudah terdaftar.` },
        { status: 409 }
      );
    }

    const created = await prisma.user.create({
      data: {
        employeeId,
        name,
        role,
        positionTitle,
        unitOrRegu,
        postId,
        phone,
        passwordHash: hashPassword(tempPassword),
        mustChangePassword: true,
      },
      include: { post: true },
    });

    scheduleDriveSync();

    return NextResponse.json({ employee: created }, { status: 201 });
  } catch (err) {
    console.error("Create employee error:", err);
    return NextResponse.json(
      { error: "Gagal menambahkan pegawai." },
      { status: 500 }
    );
  }
}
