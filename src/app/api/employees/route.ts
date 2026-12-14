import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import {
  fetchDepartmentSchedulePeriods,
  getActiveScheduleForDate,
  toUTCDateOnly,
} from "@/lib/schedule";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
  const todayUTC = toUTCDateOnly(new Date());
  const [employees, activePeriods] = await Promise.all([
    prisma.employee.findMany({
      where: { departmentId: session.departmentId },
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { biometricCredentials: true },
        },
      },
    }),
    fetchDepartmentSchedulePeriods(session.departmentId, todayUTC, todayUTC),
  ]);

  return NextResponse.json(
    employees.map(({ pinHash, ...safeEmployee }) => {
      const activeSchedule = getActiveScheduleForDate(safeEmployee.id, todayUTC, activePeriods);
      return {
        ...safeEmployee,
        hasPinSet: Boolean(pinHash),
        activeSchedule,
      };
    })
  );
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const body = await req.json();
  const { name, role, workingDays } = body;

  if (!name || !role) {
    return NextResponse.json({ error: "name and role are required." }, { status: 400 });
  }

  const employee = await prisma.employee.create({
    data: {
      departmentId: session.departmentId,
      name: String(name).trim(),
      role: String(role).trim(),
      workingDays: Array.isArray(workingDays) ? workingDays : [0, 1, 2, 3, 4, 5, 6],
    },
  });

  return NextResponse.json(employee, { status: 201 });
}
