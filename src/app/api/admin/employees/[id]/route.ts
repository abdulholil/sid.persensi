import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { hashPassword } from "@/lib/auth";
import { scheduleDriveSync } from "@/lib/gdrive";
import { ensureSqliteOptimized, prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureSqliteOptimized();
  const { user: adminUser, errorResponse } = await requireAdmin();
  if (errorResponse || !adminUser) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!target) {
      return NextResponse.json(
        { error: "Data pegawai tidak ditemukan." },
        { status: 404 }
      );
    }

    if (id === adminUser.id) {
      if (body.isActive === false) {
        return NextResponse.json(
          { error: "Tidak dapat menonaktifkan akun pengelola yang sedang aktif." },
          { status: 400 }
        );
      }
      if (body.role === "pegawai") {
        return NextResponse.json(
          { error: "Tidak dapat menurunkan peran akun pengelola sendiri." },
          { status: 400 }
        );
      }
    }

    const data: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim()) {
      data.name = body.name.trim();
    }
    if (typeof body.positionTitle === "string") {
      data.positionTitle = body.positionTitle.trim();
    }
    if (typeof body.unitOrRegu === "string") {
      data.unitOrRegu = body.unitOrRegu.trim();
    }
    if (body.postId !== undefined) {
      data.postId = body.postId || null;
    }
    if (typeof body.phone === "string") {
      data.phone = body.phone.trim();
    }
    if (typeof body.isActive === "boolean") {
      data.isActive = body.isActive;
    }
    if (body.role === "pegawai" || body.role === "pengelola") {
      data.role = body.role;
    }
    if (typeof body.resetPassword === "string" && body.resetPassword.length >= 6) {
      data.passwordHash = hashPassword(body.resetPassword);
      data.mustChangePassword = true;
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      include: { post: true },
    });

    scheduleDriveSync();

    return NextResponse.json({
      employee: {
        id: updated.id,
        employeeId: updated.employeeId,
        name: updated.name,
        role: updated.role,
        positionTitle: updated.positionTitle,
        unitOrRegu: updated.unitOrRegu,
        postId: updated.postId,
        postName: updated.post?.name ?? null,
        phone: updated.phone,
        isActive: updated.isActive,
        mustChangePassword: updated.mustChangePassword,
      },
    });
  } catch (err) {
    console.error("Update employee error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui data pegawai." },
      { status: 500 }
    );
  }
}
