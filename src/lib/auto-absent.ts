import { prisma } from "@/lib/db";
import { getLogicalShiftDate, isOvernightDepartment, timeToMinutes } from "@/lib/geo";
import { fetchDepartmentSchedulePeriods, parseISODateUTC, resolveWorkingDaysForDate } from "@/lib/schedule";

const DEFAULT_TIMEZONE = process.env.APP_TIMEZONE || "Africa/Lagos";

/**
 * Returns local calendar date ("YYYY-MM-DD") and 24-hour time ("HH:mm")
 * in the configured business timezone (defaults to Africa/Lagos, UTC+1).
 */
export function getLocalDateTimeParts(
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE
): { dateStr: string; timeStr: string } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");

  return {
    dateStr: `${get("year")}-${get("month")}-${get("day")}`,
    timeStr: `${hour}:${get("minute")}`,
  };
}

/**
 * Pure check for whether an employee's check-in window has closed for their active logical shift day.
 * Supports both standard daytime shifts and overnight shifts crossing midnight.
 * Never evaluates dates prior to the current active shift (prevents resurrecting purged historical days).
 */
export function hasCheckInWindowClosed(params: {
  currentDateStr: string;
  currentTimeStr: string;
  checkInStart: string;
  checkInEnd: string;
  checkOutStart: string;
  checkOutEnd: string;
}): { closed: boolean; shiftDateStr: string } {
  const { currentDateStr, currentTimeStr, checkInStart, checkInEnd, checkOutStart, checkOutEnd } = params;
  const overnight = isOvernightDepartment({
    checkInStart,
    checkInEnd,
    checkOutStart,
    checkOutEnd,
  });

  const shiftDateStr = getLogicalShiftDate(currentDateStr, currentTimeStr, checkInStart, overnight);
  const curr = timeToMinutes(currentTimeStr);
  const start = timeToMinutes(checkInStart);
  const end = timeToMinutes(checkInEnd);

  if (!overnight) {
    // Standard daytime shift on currentDateStr: window closes strictly after checkInEnd
    return {
      closed: curr > end,
      shiftDateStr,
    };
  }

  // Overnight shift: normalize on 24h cycle starting at checkInStart
  let normEnd = (end - start + 1440) % 1440;
  if (normEnd === 0 && end !== start) normEnd = 1440;
  const normCurr = (curr - start + 1440) % 1440;

  // Only mark closed if we're past checkInEnd and still within the active overnight shift window
  // (up to 2 hours past checkOutEnd, so afternoon hours before tonight's shift don't backfill yesterday)
  const outEnd = timeToMinutes(checkOutEnd);
  let normOutEnd = (outEnd - start + 1440) % 1440;
  if (normOutEnd === 0 && outEnd !== start) normOutEnd = 1440;
  const cutoffHorizon = Math.min(1439, normOutEnd + 120);

  return {
    closed: normCurr > normEnd && normCurr <= cutoffHorizon,
    shiftDateStr,
  };
}

/**
 * Idempotently marks scheduled employees in a department as ABSENT when their
 * check-in window has closed for the current active shift day and they have
 * not checked in. Uses `skipDuplicates: true` so existing check-ins or manual
 * admin overrides (PRESENT, LATE, EXCUSED, OFF_DAY) are never overwritten.
 */
export async function ensureAutoAbsentMarksForDepartment(
  departmentId: string,
  now: Date = new Date()
): Promise<number> {
  const dept = await prisma.department.findUnique({
    where: { id: departmentId },
    select: {
      id: true,
      checkInStartTime: true,
      checkInEndTime: true,
      checkOutStartTime: true,
      checkOutEndTime: true,
      employees: {
        where: { active: true },
        select: {
          id: true,
          workingDays: true,
          customCheckInStartTime: true,
          customCheckInEndTime: true,
          customCheckOutStartTime: true,
          customCheckOutEndTime: true,
        },
      },
    },
  });

  if (!dept || dept.employees.length === 0) return 0;

  const { dateStr: currentDateStr, timeStr: currentTimeStr } = getLocalDateTimeParts(now);

  // Determine which employees have a closed check-in window right now and on which shiftDateStr
  const candidatesByDate = new Map<string, typeof dept.employees>();

  for (const emp of dept.employees) {
    const { closed, shiftDateStr } = hasCheckInWindowClosed({
      currentDateStr,
      currentTimeStr,
      checkInStart: emp.customCheckInStartTime || dept.checkInStartTime,
      checkInEnd: emp.customCheckInEndTime || dept.checkInEndTime,
      checkOutStart: emp.customCheckOutStartTime || dept.checkOutStartTime,
      checkOutEnd: emp.customCheckOutEndTime || dept.checkOutEndTime,
    });

    if (closed) {
      const list = candidatesByDate.get(shiftDateStr) ?? [];
      list.push(emp);
      candidatesByDate.set(shiftDateStr, list);
    }
  }

  if (candidatesByDate.size === 0) return 0;

  let totalCreated = 0;

  for (const [shiftDateStr, candidates] of candidatesByDate.entries()) {
    const shiftDate = parseISODateUTC(shiftDateStr);
    if (!shiftDate) continue;

    const dow = shiftDate.getUTCDay();
    const [periods, existing] = await Promise.all([
      fetchDepartmentSchedulePeriods(departmentId, shiftDate, shiftDate),
      prisma.attendance.findMany({
        where: {
          date: shiftDate,
          employeeId: { in: candidates.map((c) => c.id) },
        },
        select: { employeeId: true },
      }),
    ]);

    const existingEmpIds = new Set(existing.map((e) => e.employeeId));
    const toCreate: {
      employeeId: string;
      date: Date;
      status: "ABSENT";
      note: string;
      checkInMethod: string;
    }[] = [];

    for (const emp of candidates) {
      if (existingEmpIds.has(emp.id)) continue;

      const effectiveWorkingDays = resolveWorkingDaysForDate(
        emp.workingDays,
        emp.id,
        shiftDate,
        periods
      );

      // Only mark scheduled employees absent; off-duty staff stay off
      if (!effectiveWorkingDays.includes(dow)) continue;

      toCreate.push({
        employeeId: emp.id,
        date: shiftDate,
        status: "ABSENT",
        note: "Auto-marked absent (missed check-in window)",
        checkInMethod: "AUTO_ABSENT",
      });
    }

    if (toCreate.length > 0) {
      const res = await prisma.attendance.createMany({
        data: toCreate,
        skipDuplicates: true,
      });
      totalCreated += res.count;
    }
  }

  return totalCreated;
}

/**
 * Runs auto-absent enforcement across all departments (for scheduled cron triggers).
 */
export async function ensureAutoAbsentMarksForAllDepartments(now: Date = new Date()): Promise<number> {
  const departments = await prisma.department.findMany({ select: { id: true } });
  let total = 0;
  for (const d of departments) {
    total += await ensureAutoAbsentMarksForDepartment(d.id, now);
  }
  return total;
}
