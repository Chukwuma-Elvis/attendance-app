import { prisma } from "@/lib/db";

export type SchedulePeriodWithAssignments = {
  id: string;
  name: string;
  validFrom: Date;
  validTo: Date;
  createdAt: Date;
  assignments: {
    employeeId: string;
    workingDays: number[];
  }[];
};

export type ActiveScheduleSummary = {
  id: string;
  name: string;
  validFrom: string; // YYYY-MM-DD
  validTo: string; // YYYY-MM-DD
  workingDays: number[];
};

export function toUTCDateOnly(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function toISODateUTC(d: Date): string {
  return toUTCDateOnly(d).toISOString().slice(0, 10);
}

export function parseISODateUTC(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Pure date-based schedule resolution:
 * Returns the active SchedulePeriod + workingDays for an employee on a specific UTC date.
 * If multiple periods overlap the date, the most recently created period containing an
 * assignment for the employee wins. Outside all periods, returns null (caller falls back
 * to Employee.workingDays).
 */
export function getActiveScheduleForDate(
  employeeId: string,
  date: Date,
  periods: SchedulePeriodWithAssignments[]
): ActiveScheduleSummary | null {
  const targetMs = toUTCDateOnly(date).getTime();

  // Sort newest-created first so newer published schedules override overlapping older ones
  const sorted = [...periods].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  for (const period of sorted) {
    const fromMs = toUTCDateOnly(period.validFrom).getTime();
    const toMs = toUTCDateOnly(period.validTo).getTime();
    if (targetMs >= fromMs && targetMs <= toMs) {
      const assignment = period.assignments.find((a) => a.employeeId === employeeId);
      if (assignment) {
        return {
          id: period.id,
          name: period.name,
          validFrom: toISODateUTC(period.validFrom),
          validTo: toISODateUTC(period.validTo),
          workingDays: assignment.workingDays,
        };
      }
    }
  }

  return null;
}

/**
 * Resolves the effective workingDays array (0=Sun..6=Sat) for an employee on a specific date.
 * Automatically reverts to baseWorkingDays once a SchedulePeriod's validTo date has passed.
 */
export function resolveWorkingDaysForDate(
  baseWorkingDays: number[],
  employeeId: string,
  date: Date,
  periods: SchedulePeriodWithAssignments[]
): number[] {
  const active = getActiveScheduleForDate(employeeId, date, periods);
  return active ? active.workingDays : baseWorkingDays;
}

/**
 * Fetches all SchedulePeriods overlapping [from, to] for a department.
 * Fails gracefully to [] if the additive migration has not yet been deployed.
 */
export async function fetchDepartmentSchedulePeriods(
  departmentId: string,
  from: Date,
  to: Date
): Promise<SchedulePeriodWithAssignments[]> {
  try {
    return await prisma.schedulePeriod.findMany({
      where: {
        departmentId,
        validFrom: { lte: toUTCDateOnly(to) },
        validTo: { gte: toUTCDateOnly(from) },
      },
      orderBy: { createdAt: "desc" },
      include: {
        assignments: {
          select: {
            employeeId: true,
            workingDays: true,
          },
        },
      },
    });
  } catch (err: any) {
    // P2021 = table does not exist yet (e.g. before Render runs prisma migrate deploy)
    if (err?.code === "P2021") {
      return [];
    }
    throw err;
  }
}
