import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const employeeId = String(body.employeeId ?? "").trim();
    const password = String(body.password ?? "");

    if (!employeeId || !password) {
      return NextResponse.json(
        { error: "NIP / ID Pegawai dan kata sandi wajib diisi." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { employeeId },
      include: { post: true },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "NIP / ID Pegawai atau kata sandi tidak sesuai." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Akun Anda berstatus nonaktif. Hubungi pengelola instansi." },
        { status: 403 }
      );
    }

    const role = user.role === "pengelola" ? "pengelola" : "pegawai";
    const token = signSessionToken({ userId: user.id, role });

    const res = NextResponse.json({
      user: {
        id: user.id,
        employeeId: user.employeeId,
        name: user.name,
        role: user.role,
        positionTitle: user.positionTitle,
        unitOrRegu: user.unitOrRegu,
        postName: user.post?.name ?? null,
        mustChangePassword: user.mustChangePassword,
      },
      mustChangePassword: user.mustChangePassword,
    });

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.url.startsWith("https://");

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });

    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses masuk." },
      { status: 500 }
    );
  }
}
