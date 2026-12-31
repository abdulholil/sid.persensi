import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import {
  getDriveConfig,
  getDriveConnectionInfo,
  isGoogleDriveConfigured,
  migrateAllToGoogleDrive,
  readSyncState,
  restoreFromGoogleDrive,
} from "@/lib/gdrive";
import { prisma } from "@/lib/prisma";
import { listLocalUploadKeys } from "@/lib/storage";

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const cfg = getDriveConfig();
  const [users, schedules, attendances, leaves, reports, localUploads] =
    await Promise.all([
      prisma.user.count(),
      prisma.schedule.count(),
      prisma.attendance.count(),
      prisma.leaveRequest.count(),
      prisma.taskReport.count(),
      listLocalUploadKeys(),
    ]);

  const localStats = {
    users,
    schedules,
    attendances,
    leaves,
    reports,
    uploadFiles: localUploads.length,
  };

  if (!isGoogleDriveConfigured()) {
    return NextResponse.json({
      configured: false,
      autoSync: cfg.autoSync,
      folderName: cfg.folderName,
      state: readSyncState(),
      localStats,
      account: null,
      remoteBackups: [],
    });
  }

  try {
    const info = await getDriveConnectionInfo();
    return NextResponse.json({ ...info, localStats });
  } catch (err) {
    return NextResponse.json({
      configured: true,
      connectionError:
        err instanceof Error ? err.message : "Gagal terhubung ke Google Drive.",
      autoSync: cfg.autoSync,
      folderName: cfg.folderName,
      state: readSyncState(),
      localStats,
      account: null,
      remoteBackups: [],
    });
  }
}

export async function POST(req: Request) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  if (!isGoogleDriveConfigured()) {
    return NextResponse.json(
      {
        error:
          "Kredensial OAuth2 Google Drive belum diatur di .env.local (GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET, GOOGLE_DRIVE_REFRESH_TOKEN).",
      },
      { status: 400 }
    );
  }

  try {
    const body = await req.json();
    const action = String(body.action ?? "migrate");

    if (action === "test") {
      const info = await getDriveConnectionInfo();
      return NextResponse.json(info);
    }

    if (action === "restore" || action === "pull") {
      const result = await restoreFromGoogleDrive();
      return NextResponse.json(result);
    }

    const result = await migrateAllToGoogleDrive();
    return NextResponse.json(result);
  } catch (err) {
    console.error("Google Drive action error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Operasi Google Drive gagal dijalankan.",
      },
      { status: 500 }
    );
  }
}
