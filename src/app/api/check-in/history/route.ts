import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureAutoAbsentMarksForDepartment, getLocalDateTimeParts } from "@/lib/auto-absent";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";
import { fetchDepartmentSchedulePeriods, resolveWorkingDaysForDate, toISODateUTC } from "@/lib/schedule";
import { badRequestResponse, isValidId, safeErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * GET /api/check-in/history?employeeId=<id>&month=<YYYY-MM>
 * Public, rate-limited endpoint for the /check-in portal so an employee can view
 * their own monthly attendance history immediately after selecting their name.
 *
 * Security hygiene (PentAGI baseline):
 * - Strictly validates employeeId with isValidId
 * - Rate-limited per IP
 * - Never exposes employee roles, PIN hashes, GPS coordinates, or internal admin notes
 */
export async function GET(req: NextRequest) {
  const rl = checkRateLimit(req, 30, 60 * 1000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.resetMs);
  }

  try {
    const employeeId = req.nextUrl.searchParams.get("employeeId");
    if (!isValidId(employeeId)) {
      return badRequestResponse("Invalid or missing employeeId.");
    }

    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, active: true },
      select: {
        id: true,
        name: true,
        departmentId: true,
        workingDays: true,
      },
    });

    if (!employee) {
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    // Ensure today's auto-absent marks are reflected before reading monthly history
    await ensureAutoAbsentMarksForDepartment(employee.departmentId).catch((err) => {
      console.error("[auto-absent] non-fatal check error:", err);
    });

    const { dateStr: todayStr } = getLocalDateTimeParts();
    const defaultMonth = todayStr.slice(0, 7);
    const monthParam = req.nextUrl.searchParams.get("month");
    const targetMonth = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : defaultMonth;

    const [yearStr, mStr] = targetMonth.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(mStr, 10);
    if (month < 1 || month > 12) {
      return badRequestResponse("Invalid month parameter.");
    }

    const from = new Date(Date.UTC(year, month - 1, 1));
    const totalDaysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const to = new Date(Date.UTC(year, month - 1, totalDaysInMonth));

    const [records, periods] = await Promise.all([
      prisma.attendance.findMany({
        where: {
          employeeId: employee.id,
          date: { gte: from, lte: to },
        },
        select: {
          date: true,
          status: true,
          checkInTime: true,
          checkOutTime: true,
        },
        orderBy: { date: "asc" },
      }),
      fetchDepartmentSchedulePeriods(employee.departmentId, from, to),
    ]);

    const recordMap = new Map(records.map((r) => [toISODateUTC(r.date), r]));

    let present = 0;
    let late = 0;
    let absent = 0;
    let excused = 0;
    let offDay = 0;

    const days = Array.from({ length: totalDaysInMonth }, (_, idx) => {
      const dayNum = idx + 1;
      const dateStr = `${yearStr}-${mStr}-${String(dayNum).padStart(2, "0")}`;
      const dayDate = new Date(Date.UTC(year, month - 1, dayNum));
      const dayOfWeek = dayDate.getUTCDay();
      const rec = recordMap.get(dateStr);
      const effectiveWorkingDays = resolveWorkingDaysForDate(
        employee.workingDays,
        employee.id,
        dayDate,
        periods
      );

      let status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED" | "OFF" | null = null;
      if (rec) {
        status = rec.status === "OFF_DAY" ? "OFF" : rec.status;
      } else if (!effectiveWorkingDays.includes(dayOfWeek)) {
        status = "OFF";
      }

      if (status === "PRESENT") present++;
      else if (status === "LATE") late++;
      else if (status === "ABSENT") absent++;
      else if (status === "EXCUSED") excused++;
      else if (status === "OFF") offDay++;

      return {
        date: dateStr,
        dayNum,
        dayOfWeek,
        dayLabel: DAY_LABELS[dayOfWeek],
        status,
        checkInTime: rec?.checkInTime ? rec.checkInTime.toISOString() : null,
        checkOutTime: rec?.checkOutTime ? rec.checkOutTime.toISOString() : null,
      };
    });

    return NextResponse.json(
      {
        employeeName: employee.name,
        month: targetMonth,
        monthLabel: `${MONTH_NAMES[month - 1]} ${year}`,
        today: todayStr,
        firstDayOfWeek: from.getUTCDay(),
        summary: {
          present,
          late,
          absent,
          excused,
          offDay,
        },
        days,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (err) {
    return safeErrorResponse(err, "Failed to load attendance history.");
  }
}
