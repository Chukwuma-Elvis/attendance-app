import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { parseISODateUTC, toISODateUTC } from "@/lib/schedule";
import { badRequestResponse, isValidId, safeErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const periods = await prisma.schedulePeriod.findMany({
      where: { departmentId: session.departmentId },
      orderBy: [{ validFrom: "desc" }, { createdAt: "desc" }],
      include: {
        assignments: {
          include: {
            employee: {
              select: { id: true, name: true, role: true, active: true },
            },
          },
        },
      },
    });

    const formatted = periods.map((p) => ({
      id: p.id,
      name: p.name,
      validFrom: toISODateUTC(p.validFrom),
      validTo: toISODateUTC(p.validTo),
      createdBy: p.createdBy,
      createdAt: p.createdAt.toISOString(),
      assignments: p.assignments.map((a) => ({
        employeeId: a.employeeId,
        employeeName: a.employee.name,
        employeeRole: a.employee.role,
        workingDays: a.workingDays,
      })),
    }));

    return NextResponse.json({ periods: formatted });
  } catch (err: any) {
    if (err?.code === "P2021") {
      return NextResponse.json({ periods: [], migrationPending: true });
    }
    return safeErrorResponse(err, "Failed to load schedules.");
  }
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const rawName = typeof body?.name === "string" ? body.name.trim() : "";
    const rawValidFrom = typeof body?.validFrom === "string" ? body.validFrom.trim() : "";
    const rawValidTo = typeof body?.validTo === "string" ? body.validTo.trim() : "";
    const rawAssignments = Array.isArray(body?.assignments) ? body.assignments : null;

    if (!rawName || rawName.length > 100) {
      return badRequestResponse("Schedule name is required (max 100 characters).");
    }

    const validFrom = parseISODateUTC(rawValidFrom);
    const validTo = parseISODateUTC(rawValidTo);
    if (!validFrom || !validTo) {
      return badRequestResponse("Valid start and end dates (YYYY-MM-DD) are required.");
    }
    if (validFrom.getTime() > validTo.getTime()) {
      return badRequestResponse("Start date must be on or before end date.");
    }
    if (!rawAssignments || rawAssignments.length === 0) {
      return badRequestResponse("At least one employee assignment is required.");
    }

    // Validate all employee IDs and day numbers
    const sanitizedAssignments: { employeeId: string; workingDays: number[] }[] = [];
    const seenEmpIds = new Set<string>();

    for (const item of rawAssignments) {
      if (!item || !isValidId(item.employeeId)) {
        return badRequestResponse("Invalid employeeId in schedule assignments.");
      }
      if (seenEmpIds.has(item.employeeId)) {
        return badRequestResponse("Duplicate employeeId in schedule assignments.");
      }
      seenEmpIds.add(item.employeeId);

      if (!Array.isArray(item.workingDays)) {
        return badRequestResponse("workingDays must be an array of integers (0-6).");
      }
      const filteredDays: number[] = (item.workingDays as unknown[]).filter(
        (d): d is number => typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6
      );
      const uniqueDays = Array.from(new Set(filteredDays)).sort((a, b) => a - b);

      sanitizedAssignments.push({
        employeeId: item.employeeId,
        workingDays: uniqueDays,
      });
    }

    // Verify every employee belongs to the admin's department
    const validDeptEmployees = await prisma.employee.findMany({
      where: {
        departmentId: session.departmentId,
        id: { in: Array.from(seenEmpIds) },
      },
      select: { id: true },
    });

    if (validDeptEmployees.length !== seenEmpIds.size) {
      return NextResponse.json(
        { error: "One or more employees do not belong to your department." },
        { status: 403 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      return tx.schedulePeriod.create({
        data: {
          departmentId: session.departmentId,
          name: rawName,
          validFrom,
          validTo,
          createdBy: session.username,
          assignments: {
            create: sanitizedAssignments.map((a) => ({
              employeeId: a.employeeId,
              workingDays: a.workingDays,
            })),
          },
        },
        include: {
          assignments: {
            include: {
              employee: { select: { id: true, name: true, role: true } },
            },
          },
        },
      });
    });

    return NextResponse.json(
      {
        period: {
          id: created.id,
          name: created.name,
          validFrom: toISODateUTC(created.validFrom),
          validTo: toISODateUTC(created.validTo),
          createdBy: created.createdBy,
          createdAt: created.createdAt.toISOString(),
          assignments: created.assignments.map((a) => ({
            employeeId: a.employeeId,
            employeeName: a.employee.name,
            employeeRole: a.employee.role,
            workingDays: a.workingDays,
          })),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return safeErrorResponse(err, "Failed to publish schedule.");
  }
}
