import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { toISODateUTC, toUTCDateOnly } from "@/lib/schedule";
import { badRequestResponse, safeErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const PURGE_CONFIRM_PHRASE = "PURGE PRIOR DEDUCTIONS";

/**
 * GET /api/admin/purge-deductions
 * Dry-run preview of records prior to today (UTC) that would be purged for the
 * logged-in Owner's department. Strictly OWNER-only.
 */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "OWNER") {
    return NextResponse.json(
      { error: "Forbidden: Only department managers (OWNER) can purge deduction records." },
      { status: 403 }
    );
  }

  try {
    const todayUTC = toUTCDateOnly(new Date());

    const [infractionCount, lateOrAbsentCount, pendingChangeCount, preservedPresentOrExcusedCount] =
      await Promise.all([
        prisma.infraction.count({
          where: {
            employee: { departmentId: session.departmentId },
            date: { lt: todayUTC },
          },
        }),
        prisma.attendance.count({
          where: {
            employee: { departmentId: session.departmentId },
            date: { lt: todayUTC },
            status: { in: ["LATE", "ABSENT"] },
          },
        }),
        prisma.pendingChange.count({
          where: {
            departmentId: session.departmentId,
            status: "PENDING",
            kind: { in: ["ATTENDANCE", "INFRACTION"] },
            createdAt: { lt: todayUTC },
          },
        }),
        prisma.attendance.count({
          where: {
            employee: { departmentId: session.departmentId },
            date: { lt: todayUTC },
            status: { in: ["PRESENT", "EXCUSED"] },
          },
        }),
      ]);

    return NextResponse.json({
      cutoffDate: toISODateUTC(todayUTC),
      departmentName: session.departmentName,
      preview: {
        infractions: infractionCount,
        lateOrAbsentAttendance: lateOrAbsentCount,
        stalePendingApprovals: pendingChangeCount,
        preservedPresentOrExcused: preservedPresentOrExcusedCount,
      },
      confirmPhrase: PURGE_CONFIRM_PHRASE,
    });
  } catch (err) {
    return safeErrorResponse(err, "Failed to calculate purge preview.");
  }
}

/**
 * POST /api/admin/purge-deductions
 * Atomically deletes all Infraction rows, LATE/ABSENT Attendance rows prior to today UTC,
 * and stale PENDING deduction PendingChange rows for the Owner's department.
 * Preserves PRESENT/EXCUSED attendance and all records on or after today UTC.
 */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "OWNER") {
    return NextResponse.json(
      { error: "Forbidden: Only department managers (OWNER) can purge deduction records." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const confirmPhrase = typeof body?.confirmPhrase === "string" ? body.confirmPhrase.trim() : "";

    if (confirmPhrase !== PURGE_CONFIRM_PHRASE) {
      return badRequestResponse(
        `Confirmation phrase mismatch. Type "${PURGE_CONFIRM_PHRASE}" exactly to proceed.`
      );
    }

    const todayUTC = toUTCDateOnly(new Date());

    const result = await prisma.$transaction(async (tx) => {
      const deletedInfractions = await tx.infraction.deleteMany({
        where: {
          employee: { departmentId: session.departmentId },
          date: { lt: todayUTC },
        },
      });

      const deletedLateOrAbsent = await tx.attendance.deleteMany({
        where: {
          employee: { departmentId: session.departmentId },
          date: { lt: todayUTC },
          status: { in: ["LATE", "ABSENT"] },
        },
      });

      const deletedPending = await tx.pendingChange.deleteMany({
        where: {
          departmentId: session.departmentId,
          status: "PENDING",
          kind: { in: ["ATTENDANCE", "INFRACTION"] },
          createdAt: { lt: todayUTC },
        },
      });

      return {
        infractions: deletedInfractions.count,
        lateOrAbsentAttendance: deletedLateOrAbsent.count,
        stalePendingApprovals: deletedPending.count,
      };
    });

    return NextResponse.json({
      ok: true,
      cutoffDate: toISODateUTC(todayUTC),
      departmentName: session.departmentName,
      deleted: result,
    });
  } catch (err) {
    return safeErrorResponse(err, "Failed to purge prior deduction records.");
  }
}
