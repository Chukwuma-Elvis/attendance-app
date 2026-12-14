"use client";

import { useEffect, useMemo, useState } from "react";
import {
  IconCalendarRange,
  IconCheck,
  IconGrip,
  IconPlus,
  IconTrash,
  IconX,
} from "@/components/ui/Icons";

type Employee = {
  id: string;
  name: string;
  role: string;
  active: boolean;
  workingDays: number[];
  activeSchedule?: {
    id: string;
    name: string;
    validFrom: string;
    validTo: string;
    workingDays: number[];
  } | null;
};

type PublishedPeriod = {
  id: string;
  name: string;
  validFrom: string;
  validTo: string;
  createdBy: string;
  createdAt: string;
  assignments: {
    employeeId: string;
    employeeName: string;
    employeeRole: string;
    workingDays: number[];
  }[];
};

const DAYS = [
  { n: 0, short: "Sun", full: "Sunday" },
  { n: 1, short: "Mon", full: "Monday" },
  { n: 2, short: "Tue", full: "Tuesday" },
  { n: 3, short: "Wed", full: "Wednesday" },
  { n: 4, short: "Thu", full: "Thursday" },
  { n: 5, short: "Fri", full: "Friday" },
  { n: 6, short: "Sat", full: "Saturday" },
] as const;

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDaysISO(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysInclusive(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00Z`).getTime();
  const b = new Date(`${to}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
  return Math.round((b - a) / 86400000) + 1;
}

function periodStatus(validFrom: string, validTo: string, today: string): "Active" | "Upcoming" | "Expired" {
  if (today < validFrom) return "Upcoming";
  if (today > validTo) return "Expired";
  return "Active";
}

export default function ScheduleBuilderPage() {
  const today = useMemo(() => todayISO(), []);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [periods, setPeriods] = useState<PublishedPeriod[]>([]);
  const [loading, setLoading] = useState(true);
  const [migrationPending, setMigrationPending] = useState(false);

  // Schedule metadata
  const [scheduleName, setScheduleName] = useState(`Roster (${today})`);
  const [validFrom, setValidFrom] = useState(today);
  const [validTo, setValidTo] = useState(addDaysISO(today, 6));

  // Board state: dayIndex (0..6) -> ordered array of employeeIds
  const [board, setBoard] = useState<Record<number, string[]>>({
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
  });

  // Drag & filter state
  const [draggingEmpId, setDraggingEmpId] = useState<string | null>(null);
  const [dragOverDay, setDragOverDay] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");

  // Feedback
  const [publishing, setPublishing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function loadAll(populateBoard = false) {
    setLoading(true);
    try {
      const [empRes, schedRes] = await Promise.all([
        fetch("/api/employees"),
        fetch("/api/schedules"),
      ]);
      const empData: Employee[] = empRes.ok ? await empRes.json() : [];
      const activeEmps = empData.filter((e) => e.active);
      setEmployees(activeEmps);

      if (schedRes.ok) {
        const schedJson = await schedRes.json();
        setPeriods(schedJson.periods ?? []);
        setMigrationPending(Boolean(schedJson.migrationPending));
      }

      if (populateBoard) {
        loadFromCurrentEffective(activeEmps);
      }
    } finally {
      setLoading(false);
    }
  }

  function loadFromCurrentEffective(empList: Employee[]) {
    const next: Record<number, string[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    for (const emp of empList) {
      const effectiveDays = emp.activeSchedule?.workingDays ?? emp.workingDays;
      for (const day of effectiveDays) {
        if (day >= 0 && day <= 6 && !next[day].includes(emp.id)) {
          next[day].push(emp.id);
        }
      }
    }
    setBoard(next);
  }

  function loadFromPeriod(period: PublishedPeriod) {
    const next: Record<number, string[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    for (const a of period.assignments) {
      for (const day of a.workingDays) {
        if (day >= 0 && day <= 6 && !next[day].includes(a.employeeId)) {
          next[day].push(a.employeeId);
        }
      }
    }
    setBoard(next);
    setScheduleName(`${period.name} (Copy)`);
    setFeedback({ type: "success", text: `Loaded "${period.name}" into the board.` });
  }

  function clearBoard() {
    setBoard({ 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] });
    setFeedback(null);
  }

  useEffect(() => {
    loadAll(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const empById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const roles = useMemo(() => Array.from(new Set(employees.map((e) => e.role))).sort(), [employees]);

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (roleFilter !== "ALL" && e.role !== roleFilter) return false;
      if (q && !e.name.toLowerCase().includes(q) && !e.role.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [employees, search, roleFilter]);

  function addToDay(day: number, empId: string) {
    setBoard((prev) => {
      if (prev[day].includes(empId)) return prev;
      return { ...prev, [day]: [...prev[day], empId] };
    });
  }

  function removeFromDay(day: number, empId: string) {
    setBoard((prev) => ({
      ...prev,
      [day]: prev[day].filter((id) => id !== empId),
    }));
  }

  function toggleDayForEmployee(day: number, empId: string) {
    setBoard((prev) => {
      const exists = prev[day].includes(empId);
      return {
        ...prev,
        [day]: exists ? prev[day].filter((id) => id !== empId) : [...prev[day], empId],
      };
    });
  }

  function applyDurationPreset(days: number) {
    setValidTo(addDaysISO(validFrom, days - 1));
  }

  function countDaysAssigned(empId: string): number {
    let count = 0;
    for (let d = 0; d <= 6; d++) {
      if (board[d].includes(empId)) count++;
    }
    return count;
  }

  async function publishSchedule(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!scheduleName.trim()) {
      setFeedback({ type: "error", text: "Enter a schedule name before publishing." });
      return;
    }
    if (daysInclusive(validFrom, validTo) <= 0) {
      setFeedback({ type: "error", text: "End date must be on or after the start date." });
      return;
    }
    if (employees.length === 0) {
      setFeedback({ type: "error", text: "No active employees found to schedule." });
      return;
    }

    // Build assignments for every active employee so omitted days are explicitly marked as off days
    const assignments = employees.map((emp) => {
      const workingDays: number[] = [];
      for (let d = 0; d <= 6; d++) {
        if (board[d].includes(emp.id)) {
          workingDays.push(d);
        }
      }
      return { employeeId: emp.id, workingDays };
    });

    setPublishing(true);
    try {
      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: scheduleName.trim(),
          validFrom,
          validTo,
          assignments,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Failed to publish schedule." });
        return;
      }

      setFeedback({
        type: "success",
        text: `Published "${data.period.name}" (${data.period.validFrom} to ${data.period.validTo}). Employee schedule cards now reflect this period automatically.`,
      });
      await loadAll(false);
    } finally {
      setPublishing(false);
    }
  }

  async function deletePeriod(period: PublishedPeriod) {
    if (!window.confirm(`Delete schedule "${period.name}" (${period.validFrom} to ${period.validTo})? Employees will revert to their base working days for those dates.`)) {
      return;
    }
    setDeletingId(period.id);
    try {
      const res = await fetch(`/api/schedules/${period.id}`, { method: "DELETE" });
      if (res.ok) {
        setFeedback({ type: "success", text: `Deleted schedule "${period.name}".` });
        await loadAll(false);
      } else {
        const data = await res.json().catch(() => ({}));
        setFeedback({ type: "error", text: data.error || "Failed to delete schedule." });
      }
    } finally {
      setDeletingId(null);
    }
  }

  const totalDays = daysInclusive(validFrom, validTo);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-line">
        <div>
          <h1 className="page-title">Schedule Builder</h1>
          <p className="page-subtitle">
            Drag employee tiles onto days of the week and set a validity period to update employee schedule cards automatically.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadFromCurrentEffective(employees)}
            className="btn-secondary text-xs py-1.5"
            disabled={loading}
          >
            Load current schedule
          </button>
          <button
            type="button"
            onClick={clearBoard}
            className="btn-secondary text-xs py-1.5"
          >
            Clear board
          </button>
        </div>
      </header>

      {migrationPending && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
          Database migration pending: run <code className="font-mono font-semibold">npm run db:deploy</code> against your PostgreSQL database to enable publishing schedules.
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-md border px-4 py-3 text-xs font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-950 border-emerald-200"
              : "bg-red-50 text-red-900 border-red-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Validity & Publish Bar */}
      <form onSubmit={publishSchedule} className="panel space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label htmlFor="schedule-name" className="field-label">
              Schedule name
            </label>
            <input
              id="schedule-name"
              className="input w-full"
              placeholder="e.g. December Shift Roster"
              value={scheduleName}
              onChange={(e) => setScheduleName(e.target.value)}
              required
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="schedule-from" className="field-label">
              Valid from
            </label>
            <input
              id="schedule-from"
              type="date"
              className="input w-full font-mono num"
              value={validFrom}
              onChange={(e) => setValidFrom(e.target.value)}
              required
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="schedule-to" className="field-label">
              Valid until
            </label>
            <input
              id="schedule-to"
              type="date"
              className="input w-full font-mono num"
              value={validTo}
              onChange={(e) => setValidTo(e.target.value)}
              required
            />
          </div>

          <div className="md:col-span-4 flex flex-wrap items-center justify-between md:justify-end gap-2">
            <div className="inline-flex items-center gap-1">
              {[
                { label: "1 wk", days: 7 },
                { label: "2 wks", days: 14 },
                { label: "4 wks", days: 28 },
              ].map((preset) => (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => applyDurationPreset(preset.days)}
                  className="rounded border border-line-strong bg-slate-50 px-2 py-1.5 text-xs font-medium text-ink hover:bg-slate-100"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={publishing || loading || totalDays <= 0}
              className="btn-primary text-xs"
            >
              <IconCheck size={14} />
              <span>{publishing ? "Publishing..." : "Publish schedule"}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <IconCalendarRange size={14} className="text-brand" />
            <span>
              Validity window:{" "}
              <strong className="font-mono num text-ink">
                {totalDays > 0 ? `${totalDays} day${totalDays === 1 ? "" : "s"}` : "Invalid range"}
              </strong>{" "}
              ({validFrom} to {validTo})
            </span>
          </span>
          <span>After {validTo}, employees automatically revert to their base working days.</span>
        </div>
      </form>

      {/* Main Drag-and-Drop Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Rail: Employee Tile Roster */}
        <aside className="lg:col-span-3 panel !p-0 overflow-hidden">
          <div className="p-3.5 border-b border-line space-y-2.5 bg-slate-50/70">
            <div className="flex items-center justify-between">
              <h2 className="section-title">Employees</h2>
              <span className="text-xs font-mono num text-ink-muted">{filteredRoster.length}</span>
            </div>
            <input
              type="search"
              className="input w-full text-xs py-1.5"
              placeholder="Search name or role..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="input w-full text-xs py-1.5"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter employees by role"
            >
              <option value="ALL">All roles</option>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-ink-muted">
              Drag any tile onto a day column, or click a day pill to toggle.
            </p>
          </div>

          <div className="max-h-[540px] overflow-y-auto divide-y divide-line">
            {loading && (
              <p className="p-4 text-xs text-ink-muted text-center">Loading employees...</p>
            )}
            {!loading && filteredRoster.length === 0 && (
              <p className="p-4 text-xs text-ink-muted text-center">No employees match filter.</p>
            )}
            {filteredRoster.map((emp) => {
              const assignedCount = countDaysAssigned(emp.id);
              return (
                <div
                  key={emp.id}
                  draggable
                  onDragStart={(e) => {
                    setDraggingEmpId(emp.id);
                    e.dataTransfer.setData("text/plain", emp.id);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onDragEnd={() => {
                    setDraggingEmpId(null);
                    setDragOverDay(null);
                  }}
                  className={`p-3 bg-surface hover:bg-slate-50 cursor-grab active:cursor-grabbing transition-colors space-y-2 ${
                    draggingEmpId === emp.id ? "opacity-50" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <IconGrip size={14} className="text-ink-subtle mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink truncate">{emp.name}</p>
                        <p className="text-[11px] text-ink-muted truncate">{emp.role}</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono num px-1.5 py-0.5 rounded bg-slate-100 text-ink-muted border border-line shrink-0">
                      {assignedCount}d
                    </span>
                  </div>

                  {/* Keyboard & touch fallback: direct day toggles */}
                  <div className="flex items-center gap-1 flex-wrap pl-5">
                    {DAYS.map((d) => {
                      const active = board[d.n].includes(emp.id);
                      return (
                        <button
                          key={d.n}
                          type="button"
                          onClick={() => toggleDayForEmployee(d.n, emp.id)}
                          aria-pressed={active}
                          aria-label={`${active ? "Remove" : "Assign"} ${emp.name} on ${d.full}`}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors ${
                            active
                              ? "bg-brand text-white border-brand"
                              : "bg-surface text-ink-muted border-line hover:border-line-strong"
                          }`}
                        >
                          {d.short.slice(0, 2)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right Area: 7-Day Sun–Sat Drop Board */}
        <section
          aria-label="Weekly schedule drop board"
          className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-7 gap-2.5"
        >
          {DAYS.map((day) => {
            const assignedIds = board[day.n];
            const isOver = dragOverDay === day.n;
            const unassignedForDay = employees.filter((e) => !assignedIds.includes(e.id));

            return (
              <div
                key={day.n}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                  if (dragOverDay !== day.n) setDragOverDay(day.n);
                }}
                onDragLeave={() => {
                  if (dragOverDay === day.n) setDragOverDay(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const empId = e.dataTransfer.getData("text/plain") || draggingEmpId;
                  if (empId && empById.has(empId)) {
                    addToDay(day.n, empId);
                  }
                  setDragOverDay(null);
                  setDraggingEmpId(null);
                }}
                className={`rounded-md border flex flex-col min-h-[260px] transition-colors ${
                  isOver
                    ? "border-brand bg-brand-soft/60 ring-2 ring-brand/30"
                    : "border-line bg-surface"
                }`}
              >
                <div className="px-3 py-2.5 border-b border-line bg-slate-50/80 flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">{day.short}</span>
                  <span className="text-[11px] font-mono num text-ink-muted">{assignedIds.length}</span>
                </div>

                <div className="p-2 flex-1 space-y-1.5">
                  {assignedIds.length === 0 ? (
                    <div className="h-full min-h-[120px] flex items-center justify-center text-center px-2">
                      <p className="text-[11px] text-ink-subtle">Drop employee here</p>
                    </div>
                  ) : (
                    assignedIds.map((empId) => {
                      const emp = empById.get(empId);
                      if (!emp) return null;
                      return (
                        <div
                          key={empId}
                          draggable
                          onDragStart={(e) => {
                            setDraggingEmpId(empId);
                            e.dataTransfer.setData("text/plain", empId);
                            e.dataTransfer.effectAllowed = "copy";
                          }}
                          onDragEnd={() => {
                            setDraggingEmpId(null);
                            setDragOverDay(null);
                          }}
                          className="group rounded border border-line bg-slate-50/70 hover:border-brand/50 px-2 py-1.5 flex items-center justify-between gap-1.5"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-ink truncate leading-tight">
                              {emp.name}
                            </p>
                            <p className="text-[10px] text-ink-muted truncate">{emp.role}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromDay(day.n, empId)}
                            aria-label={`Remove ${emp.name} from ${day.full}`}
                            className="text-ink-subtle hover:text-red-700 p-0.5 rounded shrink-0"
                          >
                            <IconX size={12} />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Quick click/touch add selector */}
                {unassignedForDay.length > 0 && (
                  <div className="p-2 border-t border-line/70 bg-slate-50/40">
                    <div className="relative flex items-center">
                      <IconPlus size={12} className="text-ink-subtle absolute left-2 pointer-events-none" />
                      <select
                        aria-label={`Add employee to ${day.full}`}
                        value=""
                        onChange={(e) => {
                          if (e.target.value) addToDay(day.n, e.target.value);
                        }}
                        className="w-full rounded border border-line bg-surface pl-6 pr-2 py-1 text-[11px] text-ink-muted focus:border-brand focus:outline-none"
                      >
                        <option value="">Add...</option>
                        {unassignedForDay.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>

      {/* Published Schedules List */}
      <section className="panel !p-0 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-line flex items-center justify-between">
          <div>
            <h2 className="section-title">Published schedules</h2>
            <p className="text-xs text-ink-muted">
              Active schedules override base working days during their validity window.
            </p>
          </div>
          <span className="text-xs font-mono num text-ink-muted">{periods.length} total</span>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Schedule</th>
                <th>Validity period</th>
                <th>Status</th>
                <th className="text-right">Employees</th>
                <th>Published by</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {periods.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-ink-muted py-6">
                    No published schedules yet. Build one above and click Publish schedule.
                  </td>
                </tr>
              )}
              {periods.map((p) => {
                const status = periodStatus(p.validFrom, p.validTo, today);
                const badgeClass =
                  status === "Active"
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : status === "Upcoming"
                    ? "bg-brand-soft text-brand border-brand-border"
                    : "bg-slate-100 text-ink-muted border-line";
                return (
                  <tr key={p.id}>
                    <td className="font-medium text-ink">{p.name}</td>
                    <td className="font-mono num text-xs text-ink-muted whitespace-nowrap">
                      {p.validFrom} to {p.validTo}
                    </td>
                    <td>
                      <span className={`inline-block text-[11px] font-medium rounded px-2 py-0.5 border ${badgeClass}`}>
                        {status}
                      </span>
                    </td>
                    <td className="text-right font-mono num">{p.assignments.length}</td>
                    <td className="text-ink-muted text-xs">{p.createdBy}</td>
                    <td className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => loadFromPeriod(p)}
                          className="btn-secondary text-xs py-1 px-2.5"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === p.id}
                          onClick={() => deletePeriod(p)}
                          className="btn-secondary text-xs py-1 px-2 text-red-700 hover:bg-red-50 hover:border-red-200"
                          aria-label={`Delete schedule ${p.name}`}
                        >
                          <IconTrash size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
