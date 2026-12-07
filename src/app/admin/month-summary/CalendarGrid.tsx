"use client";

import { useMemo, memo } from "react";

type DayInfo = {
  date: string;
  dayNum: number;
  dayOfWeek: number;
  dayLabel: string;
  dateLabel: string;
};

type EmployeeDayStatus = {
  date: string;
  dayNum: number;
  dayOfWeek: number;
  status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED" | "OFF" | null;
  note: string | null;
  infractionAmount: number;
};

type EmployeeRow = {
  employeeId: string;
  name: string;
  role: string;
  present: number;
  late: number;
  absent: number;
  excused: number;
  offDay: number;
  infractionsCount: number;
  infractionsTotal: number;
  cashFromAttendance: number;
  totalDeductions: number;
  attendanceRate: number | null;
  days: EmployeeDayStatus[];
};

const STATUS_CELL_CLASSES: Record<string, string> = {
  OFF: "bg-slate-100/70 text-slate-400",
  PRESENT: "bg-emerald-50/40 text-emerald-900",
  LATE: "bg-amber-50/50 text-amber-900",
  ABSENT: "bg-red-50/50 text-red-900",
  EXCUSED: "bg-slate-100/70 text-slate-700",
  "": "bg-surface text-slate-300",
};

const STATUS_BADGE_CLASSES: Record<string, string> = {
  OFF: "bg-slate-100 text-slate-500 border border-line",
  PRESENT: "bg-emerald-100/80 text-emerald-900 border border-emerald-200",
  LATE: "bg-amber-100/80 text-amber-900 border border-amber-200",
  ABSENT: "bg-red-100/80 text-red-900 border border-red-200",
  EXCUSED: "bg-slate-200/80 text-slate-800 border border-slate-300",
  "": "bg-slate-50 text-slate-400 border border-line",
};

function getStatusLabel(status: string | null): string {
  if (!status) return "—";
  if (status === "OFF") return "Off";
  return status.charAt(0) + status.slice(1).toLowerCase();
}

type CalendarGridProps = {
  employees: EmployeeRow[];
  daysInMonth: DayInfo[];
  todayStr: string;
  roleFilter: string;
  sortBy: "name" | "deductions" | "rate" | "absent" | "late";
  onEmployeeClick: (employee: EmployeeRow) => void;
};

const CalendarGrid = memo(function CalendarGrid({
  employees,
  daysInMonth,
  todayStr,
  roleFilter,
  sortBy,
  onEmployeeClick,
}: CalendarGridProps) {
  const filteredEmployees = useMemo(() => {
    return employees
      .filter((e) => roleFilter === "ALL" || e.role === roleFilter)
      .sort((a, b) => {
        if (sortBy === "deductions") return b.totalDeductions - a.totalDeductions;
        if (sortBy === "rate") return (b.attendanceRate ?? 0) - (a.attendanceRate ?? 0);
        if (sortBy === "absent") return b.absent - a.absent;
        if (sortBy === "late") return b.late - a.late;
        return a.name.localeCompare(b.name);
      });
  }, [employees, roleFilter, sortBy]);

  return (
    <div className="panel overflow-x-auto !p-0">
      <div className="min-w-full inline-block align-middle">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-line">
              <th className="sticky left-0 z-30 bg-slate-50 py-2.5 px-3 text-left font-semibold text-ink-muted min-w-[160px] border-r border-line">
                Employee
              </th>
              <th className="py-2.5 px-2 text-left font-semibold text-ink-muted min-w-[90px]">Role</th>
              {daysInMonth.map((d) => (
                <th
                  key={d.date}
                  className={`py-2 px-1 text-center font-medium min-w-[42px] max-w-[46px] border-l border-line/70 ${
                    d.dayOfWeek === 0 || d.dayOfWeek === 6
                      ? "bg-slate-100/70 text-ink-subtle"
                      : "text-ink"
                  }`}
                >
                  <div className="text-[10px] font-medium text-ink-muted">{d.dayLabel}</div>
                  <div className="text-xs font-mono num font-semibold">{d.dayNum}</div>
                </th>
              ))}
              <th className="py-2.5 px-2 text-center font-semibold text-emerald-800 bg-emerald-50/50 min-w-[42px] border-l border-line">P</th>
              <th className="py-2.5 px-2 text-center font-semibold text-amber-800 bg-amber-50/50 min-w-[42px]">L</th>
              <th className="py-2.5 px-2 text-center font-semibold text-red-800 bg-red-50/50 min-w-[42px]">A</th>
              <th className="py-2.5 px-2 text-center font-semibold text-slate-700 bg-slate-100/70 min-w-[42px]">E</th>
              <th className="py-2.5 px-2 text-center font-semibold text-ink-muted bg-slate-100/40 min-w-[42px]">Off</th>
              <th className="py-2.5 px-3 text-right font-semibold text-ink min-w-[96px] border-l border-line">Deductions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {filteredEmployees.length === 0 && (
              <tr>
                <td colSpan={daysInMonth.length + 8} className="text-center text-ink-muted py-6">
                  No employees match this filter.
                </td>
              </tr>
            )}
            {filteredEmployees.map((emp) => (
              <tr key={emp.employeeId} className="hover:bg-slate-50/70">
                <td className="sticky left-0 z-20 bg-surface py-2 px-3 font-medium text-ink truncate max-w-[180px] border-r border-line">
                  <button
                    type="button"
                    onClick={() => onEmployeeClick(emp)}
                    className="text-left hover:text-brand hover:underline truncate"
                    title="View detailed calendar"
                  >
                    {emp.name}
                  </button>
                </td>

                <td className="py-2 px-2 text-ink-muted truncate max-w-[90px]">{emp.role}</td>

                {emp.days.map((day) => {
                  const status = day.status;
                  const bgClass = STATUS_CELL_CLASSES[status ?? ""] || STATUS_CELL_CLASSES[""];
                  const badgeClass = STATUS_BADGE_CLASSES[status ?? ""] || STATUS_BADGE_CLASSES[""];
                  const text = getStatusLabel(status);

                  return (
                    <td
                      key={day.date}
                      className={`p-1 text-center border-l border-line/60 relative ${bgClass} ${
                        day.date === todayStr ? "ring-1 ring-inset ring-brand/50" : ""
                      }`}
                      title={`${emp.name} (${day.date}): ${day.status ? day.status : "Unset"}${
                        day.infractionAmount > 0 ? ` — Infraction: ₦${day.infractionAmount}` : ""
                      }`}
                    >
                      <div className="flex items-center justify-center relative">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-6 rounded text-[10px] font-semibold leading-none ${badgeClass}`}
                        >
                          {text}
                        </span>
                        {day.infractionAmount > 0 && (
                          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-red-700 rounded-full border border-white" />
                        )}
                      </div>
                    </td>
                  );
                })}

                <td className="py-2 px-2 text-center font-mono num font-semibold text-emerald-800 bg-emerald-50/30 border-l border-line">
                  {emp.present}
                </td>
                <td className="py-2 px-2 text-center font-mono num font-semibold text-amber-800 bg-amber-50/30">
                  {emp.late}
                </td>
                <td className="py-2 px-2 text-center font-mono num font-semibold text-red-800 bg-red-50/30">
                  {emp.absent}
                </td>
                <td className="py-2 px-2 text-center font-mono num font-semibold text-slate-700 bg-slate-100/50">
                  {emp.excused}
                </td>
                <td className="py-2 px-2 text-center font-mono num text-ink-muted bg-slate-50/60">
                  {emp.offDay}
                </td>
                <td className="py-2 px-3 text-right font-mono num font-semibold border-l border-line whitespace-nowrap">
                  {emp.totalDeductions > 0 ? (
                    <span className="text-red-700">₦{emp.totalDeductions.toLocaleString()}</span>
                  ) : (
                    <span className="text-ink-subtle">₦0</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});

export default CalendarGrid;
