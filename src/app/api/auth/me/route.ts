import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
  }
  const institution = await prisma.institutionSettings.findUnique({
    where: { id: "default" },
  });

  return NextResponse.json({
    user: {
      id: user.id,
      employeeId: user.employeeId,
      name: user.name,
      role: user.role,
      positionTitle: user.positionTitle,
      unitOrRegu: user.unitOrRegu,
      phone: user.phone,
      postId: user.postId,
      postName: user.post?.name ?? null,
      mustChangePassword: user.mustChangePassword,
    },
    institution,
  });
}
