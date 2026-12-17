import { NextResponse } from "next/server";
import { getWibParts } from "@/lib/wib";

export async function GET() {
  const now = new Date();
  const wib = getWibParts(now);
  return NextResponse.json({
    serverTimeMs: now.getTime(),
    ...wib,
  });
}
