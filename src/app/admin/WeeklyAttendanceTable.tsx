"use client";

import { useState } from "react";

type DayStatus = "PRESENT" | "LATE" | "ABSENT" | "EXCUSED" | "OFF" | null;

export type WeekRow = {
  employeeId: string;
  name: string;
  role: string;
  days: { key: string; status: DayStatus }[];
};

type WeekDayLabel = { key: string; label: string; dateLabel: string };

const STATUS_BADGE_COLORS: Record<string, string> = {
  PRESENT: "bg-emerald-50 text-emerald-800 border border-emerald-200",
  LATE: "bg-amber-50 text-amber-800 border border-amber-200",
  ABSENT: "bg-red-50 text-red-800 border border-red-200",
  EXCUSED: "bg-slate-100 text-slate-700 border border-slate-300",
  OFF: "bg-slate-50 text-slate-500 border border-line",
};

function statusLabel(status: DayStatus) {
  if (!status) return "—";
  if (status === "OFF") return "Off";
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export default function WeeklyAttendanceTable({
  rows,
  weekDayLabels,
}: {
  rows: WeekRow[];
  weekDayLabels: WeekDayLabel[];
}) {
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"name" | "role">("name");

  const roles = Array.from(new Set(rows.map((r) => r.role))).sort();

  const filteredRows = rows
    .filter((r) => roleFilter === "ALL" || r.role === roleFilter)
    .sort((a, b) =>
      sortBy === "role" ? a.role.localeCompare(b.role) || a.name.localeCompare(b.name) : a.name.localeCompare(b.name)
    );

  return (
    <section className="panel !p-0 overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-line flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="section-title">This week&apos;s attendance</h2>
          <p className="text-xs text-ink-muted num">{filteredRows.length} employees</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <label htmlFor="week-role-filter" className="text-xs font-medium text-ink-muted">
              Role
            </label>
            <select
              id="week-role-filter"
              className="input py-1.5 text-xs"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="ALL">All roles</option>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <label htmlFor="week-sort-by" className="text-xs font-medium text-ink-muted">
              Sort
            </label>
            <select
              id="week-sort-by"
              className="input py-1.5 text-xs"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "name" | "role")}
            >
              <option value="name">Name</option>
              <option value="role">Role</option>
            </select>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th className="whitespace-nowrap">Name</th>
              <th className="whitespace-nowrap">Role</th>
              {weekDayLabels.map((d) => (
                <th key={d.key} className="!text-center w-20 whitespace-nowrap">
                  <div>{d.label}</div>
                  <div className="font-mono num font-normal text-[11px] text-ink-subtle">{d.dateLabel}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={2 + weekDayLabels.length} className="text-center text-ink-muted py-6">
                  No employees match this filter.
                </td>
              </tr>
            )}
            {filteredRows.map((r) => (
              <tr key={r.employeeId}>
                <td className="font-medium text-ink whitespace-nowrap">{r.name}</td>
                <td className="text-ink-muted whitespace-nowrap">{r.role}</td>
                {r.days.map((d) => (
                  <td key={d.key} className="!text-center w-20 whitespace-nowrap">
                    {d.status ? (
                      <span className={`inline-block text-[11px] font-medium rounded px-2 py-0.5 ${STATUS_BADGE_COLORS[d.status]}`}>
                        {statusLabel(d.status)}
                      </span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
