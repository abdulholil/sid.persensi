import { NextResponse } from "next/server";
import { getSessionUser } from "./auth";

export async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: "Belum login." }, { status: 401 }),
    };
  }
  if (user.role !== "pengelola") {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Akses ditolak. Fitur ini khusus Pengelola Instansi." },
        { status: 403 }
      ),
    };
  }
  return { user, errorResponse: null };
}
