import { NextRequest, NextResponse } from "next/server";
import { ensureAutoAbsentMarksForAllDepartments } from "@/lib/auto-absent";
import { safeErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Optional scheduled cron endpoint to enforce automatic absent marks across all departments.
 * Protected by CRON_SECRET Bearer token.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  }

  const authHeader = req.headers.get("authorization") || "";
  if (authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const markedAbsent = await ensureAutoAbsentMarksForAllDepartments();
    return NextResponse.json({ ok: true, markedAbsent });
  } catch (err) {
    return safeErrorResponse(err, "Failed to run auto-absent job.");
  }
}
