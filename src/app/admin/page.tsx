import { computeDeductions } from "@/lib/deductions";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { ensureAutoAbsentMarksForDepartment } from "@/lib/auto-absent";
import { fetchDepartmentSchedulePeriods, resolveWorkingDaysForDate } from "@/lib/schedule";
import { redirect } from "next/navigation";
import WeeklyAttendanceTable, { type WeekRow } from "./WeeklyAttendanceTable";

export const dynamic = "force-dynamic";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(n);
}

function toISODateUTC(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  await ensureAutoAbsentMarksForDepartment(session.departmentId).catch((err) =>
    console.error("[auto-absent] dashboard check error:", err)
  );

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

  const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const weekStart = new Date(todayUTC);
  weekStart.setUTCDate(todayUTC.getUTCDate() - todayUTC.getUTCDay());
  const weekDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setUTCDate(weekStart.getUTCDate() + i);
    return d;
  });
  const weekEnd = weekDates[6];

  const [employeeCount, monthBreakdown, weekEmployees, weekSchedulePeriods] = await Promise.all([
    prisma.employee.count({ where: { active: true, departmentId: session.departmentId } }),
    computeDeductions({ departmentId: session.departmentId, from: monthStart, to: monthEnd }),
    prisma.employee.findMany({
      where: { active: true, departmentId: session.departmentId },
      orderBy: { name: "asc" },
      include: { attendance: { where: { date: { gte: weekStart, lte: weekEnd } } } },
    }),
    fetchDepartmentSchedulePeriods(session.departmentId, weekStart, weekEnd),
  ]);

  const totalAbsences = monthBreakdown.reduce((s, b) => s + b.absent, 0);
  const totalLate = monthBreakdown.reduce((s, b) => s + b.late, 0);
  const totalInfractions = monthBreakdown.reduce((s, b) => s + b.minorInfractions + b.majorInfractions, 0);
  const totalDeductions = monthBreakdown.reduce((s, b) => s + b.totalDeduction, 0);

  const topDeductions = [...monthBreakdown]
    .filter((b) => b.totalDeduction > 0)
    .sort((a, b) => b.totalDeduction - a.totalDeduction)
    .slice(0, 5);

  const weekDayLabels = weekDates.map((d) => ({
    key: toISODateUTC(d),
    label: d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
    dateLabel: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`,
  }));

  const weekRows: WeekRow[] = weekEmployees.map((e) => {
    const byDate = new Map(e.attendance.map((a) => [toISODateUTC(a.date), a.status as string]));
    return {
      employeeId: e.id,
      name: e.name,
      role: e.role,
      days: weekDates.map((d) => {
        const dow = d.getUTCDay();
        const key = toISODateUTC(d);
        const status = byDate.get(key);
        // An actual recorded status (e.g. someone added despite not normally
        // being on duty) always wins over the schedule-based "Off" default.
        if (status && status !== "OFF_DAY") return { key, status: status as WeekRow["days"][number]["status"] };
        const effectiveDays = resolveWorkingDaysForDate(e.workingDays, e.id, d, weekSchedulePeriods);
        if (!effectiveDays.includes(dow)) return { key, status: "OFF" as const };
        return { key, status: null };
      }),
    };
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-line">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">{session.departmentName}</p>
        </div>
        <p className="text-xs font-mono num text-ink-muted">
          {now.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}
        </p>
      </header>

      <section aria-label="Monthly summary" className="metric-strip grid-cols-2 lg:grid-cols-5">
        <MetricCell label="Active employees" value={employeeCount.toString()} />
        <MetricCell label="Absences (month)" value={totalAbsences.toString()} />
        <MetricCell label="Lateness (month)" value={totalLate.toString()} />
        <MetricCell label="Infractions (month)" value={totalInfractions.toString()} />
        <MetricCell
          label="Total deductions"
          value={formatCurrency(totalDeductions)}
          accent
          className="col-span-2 lg:col-span-1"
        />
      </section>

      <section className="panel !p-0 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-line flex items-center justify-between">
          <h2 className="section-title">Top deductions this month</h2>
          <span className="text-xs text-ink-muted num">{topDeductions.length} of 5 shown</span>
        </div>
        {topDeductions.length === 0 ? (
          <p className="px-4 sm:px-5 py-6 text-sm text-ink-muted">No deductions recorded this month.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="w-12">#</th>
                  <th>Employee</th>
                  <th className="text-right">Absences</th>
                  <th className="text-right">Late</th>
                  <th className="text-right">Total deduction</th>
                </tr>
              </thead>
              <tbody>
                {topDeductions.map((b, idx) => (
                  <tr key={b.employeeId}>
                    <td className="font-mono num text-xs text-ink-muted">{idx + 1}</td>
                    <td className="font-medium text-ink">{b.name}</td>
                    <td className="text-right font-mono num text-ink-muted">{b.absent}</td>
                    <td className="text-right font-mono num text-ink-muted">{b.late}</td>
                    <td className="text-right font-mono num font-semibold text-red-700">
                      {formatCurrency(b.totalDeduction)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <WeeklyAttendanceTable rows={weekRows} weekDayLabels={weekDayLabels} />
    </div>
  );
}

function MetricCell({
  label,
  value,
  accent,
  className = "",
}: {
  label: string;
  value: string;
  accent?: boolean;
  className?: string;
}) {
  return (
    <div className={`px-4 py-3.5 ${className}`}>
      <p className="text-xs font-medium text-ink-muted">{label}</p>
      <p className={`text-xl sm:text-2xl font-semibold font-mono num mt-1 ${accent ? "text-brand" : "text-ink"}`}>
        {value}
      </p>
    </div>
  );
}
