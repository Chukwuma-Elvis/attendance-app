"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { dayHeaderLabel, shiftDate, todayISO, STATUS_BUTTON_COLORS } from "@/lib/utils/optimization";
import { IconClock, IconKey, IconX } from "@/components/ui/Icons";

type Row = {
  employeeId: string;
  name: string;
  role: string;
  status: string | null;
  note: string | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  checkInMethod?: string | null;
  checkOutMethod?: string | null;
};

type OffDutyEmployee = {
  employeeId: string;
  name: string;
  role: string;
};

type PendingChange = {
  kind: "ATTENDANCE" | "INFRACTION" | "PENALTY_RULE";
  status: "PENDING" | "APPROVED" | "REJECTED";
  payload: { employeeId: string; date: string; status: string };
};

const STATUSES = ["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const;

const STATUS_COLORS: Record<string, string> = {
  PRESENT: "bg-emerald-50 text-emerald-800 border-emerald-300 focus:ring-emerald-500",
  LATE: "bg-amber-50 text-amber-800 border-amber-300 focus:ring-amber-500",
  ABSENT: "bg-red-50 text-red-800 border-red-300 focus:ring-red-500",
  EXCUSED: "bg-slate-100 text-slate-800 border-slate-300 focus:ring-slate-500",
};

const STATUS_SELECT_COLORS: Record<string, string> = {
  PRESENT: "bg-emerald-50 text-emerald-800 border-emerald-300 focus:ring-emerald-500",
  LATE: "bg-amber-50 text-amber-800 border-amber-300 focus:ring-amber-500",
  ABSENT: "bg-red-50 text-red-800 border-red-300 focus:ring-red-500",
  EXCUSED: "bg-slate-100 text-slate-800 border-slate-300 focus:ring-slate-500",
};

function formatClock(iso?: string | null) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "—";
  }
}

function statusSelectClasses(status: string | null) {
  const colors = status ? STATUS_SELECT_COLORS[status] : "bg-surface text-ink border-line-strong focus:ring-brand/20";
  return `rounded border px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 ${colors}`;
}

export default function AttendancePage() {
  const [date, setDate] = useState(todayISO());
  const [rows, setRows] = useState<Row[]>([]);
  const [initialRows, setInitialRows] = useState<Row[]>([]);
  const [offDuty, setOffDuty] = useState<OffDutyEmployee[]>([]);
  const [pendingByEmployee, setPendingByEmployee] = useState<Record<string, string>>({});
  const [addingId, setAddingId] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"name" | "role">("name");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [showTimes, setShowTimes] = useState(false);
  const [highlightedEmployeeId, setHighlightedEmployeeId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qDate = params.get("date");
    const qEmp = params.get("employeeId");
    if (qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate)) {
      setDate(qDate);
    }
    if (qEmp) {
      setHighlightedEmployeeId(qEmp);
      setRoleFilter("ALL");
      setShowTimes(true);
    }
  }, []);

  useEffect(() => {
    if (!loading && highlightedEmployeeId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`attendance-row-${highlightedEmployeeId}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [loading, highlightedEmployeeId]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("attendance_show_times");
      if (saved !== null) {
        setShowTimes(saved === "true");
      }
    } catch {}
  }, []);

  function toggleShowTimes() {
    setShowTimes((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("attendance_show_times", String(next));
      } catch {}
      return next;
    });
  }

  async function load(d: string) {
    setLoading(true);
    const [res, approvalsRes] = await Promise.all([
      fetch(`/api/attendance?date=${d}`),
      fetch("/api/approvals"),
    ]);
    const data = await res.json();
    const approvalsData = await approvalsRes.json().catch(() => ({ changes: [] }));
    setRows(data.rows);
    setInitialRows(data.rows);
    setOffDuty(data.offDuty);
    const pending: Record<string, string> = {};
    for (const c of approvalsData.changes ?? []) {
      const change = c as PendingChange;
      if (change.kind === "ATTENDANCE" && change.status === "PENDING" && change.payload.date === d) {
        pending[change.payload.employeeId] = change.payload.status;
      }
    }
    setPendingByEmployee(pending);
    setAddingId("");
    setLoading(false);
  }

  useEffect(() => {
    load(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  function setStatus(employeeId: string, status: string) {
    setRows((prev) => prev.map((r) => (r.employeeId === employeeId ? { ...r, status } : r)));
  }

  function markAll(status: string) {
    setRows((prev) =>
      prev.map((r) => (roleFilter === "ALL" || r.role === roleFilter ? { ...r, status } : r))
    );
  }

  function addOffDutyEmployee() {
    if (!addingId) return;
    const emp = offDuty.find((e) => e.employeeId === addingId);
    if (!emp) return;
    setRows((prev) => [...prev, { employeeId: emp.employeeId, name: emp.name, role: emp.role, status: null, note: null }]);
    setOffDuty((prev) => prev.filter((e) => e.employeeId !== addingId));
    setAddingId("");
  }

  async function save() {
    setSaving(true);
    setSavedMsg(null);
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date,
        records: rows.map((r) => ({ employeeId: r.employeeId, status: r.status ?? "" })),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    setSavedMsg(
      data.queued
        ? `Saved. ${data.queued} change(s) sent to the owner for approval.`
        : "Saved."
    );
    load(date);
    setTimeout(() => setSavedMsg(null), 4000);
  }

  const hasChanges = useMemo(() => {
    if (loading) return false;
    if (rows.length !== initialRows.length) return true;
    return rows.some((r) => {
      const orig = initialRows.find((i) => i.employeeId === r.employeeId);
      if (!orig) return true;
      return (r.status ?? "") !== (orig.status ?? "");
    });
  }, [rows, initialRows, loading]);

  const roles = Array.from(new Set(rows.map((r) => r.role))).sort();

  const displayRows = rows
    .filter((r) => roleFilter === "ALL" || r.role === roleFilter)
    .sort((a, b) =>
      sortBy === "role" ? a.role.localeCompare(b.role) || a.name.localeCompare(b.name) : a.name.localeCompare(b.name)
    );

  return (
    <div className="space-y-6">
      <div className="panel">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-ink-muted">Mark attendance</p>
            <div className="flex items-center gap-2 sm:gap-3 mt-1">
              <button
                onClick={() => setDate((d) => shiftDate(d, -1))}
                aria-label="Previous day"
                className="btn-secondary text-base px-2.5 py-1 shrink-0"
              >
                ‹
              </button>
              <h1 className="text-lg sm:text-2xl font-semibold tracking-tight text-ink">{dayHeaderLabel(date)}</h1>
              <button
                onClick={() => setDate((d) => shiftDate(d, 1))}
                aria-label="Next day"
                className="btn-secondary text-base px-2.5 py-1 shrink-0"
              >
                ›
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <input type="date" className="input text-xs sm:text-sm font-mono num font-medium" value={date} onChange={(e) => setDate(e.target.value)} />
            <button className="btn-primary text-xs sm:text-sm" onClick={save} disabled={saving || !hasChanges}>
              {saving ? "Saving..." : "Save changes"}
            </button>
            {savedMsg && <span className="text-xs sm:text-sm text-signal-okText font-medium">{savedMsg}</span>}
          </div>
        </div>
      </div>
      {highlightedEmployeeId && (
        <div className="bg-amber-50 border border-amber-200 text-amber-950 text-xs px-4 py-3 rounded-md flex items-center justify-between flex-wrap gap-2">
          <div>
            <span className="font-semibold">Focused attendance record:</span>{" "}
            <span>
              Viewing <span className="font-mono num font-medium">{date}</span> for the selected employee from itemized deductions.
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/admin/month-summary?month=${date.slice(0, 7)}&view=deductions`}
              className="text-amber-900 underline hover:text-ink font-medium"
            >
              Back to itemized deductions
            </Link>
            <button
              onClick={() => setHighlightedEmployeeId(null)}
              className="text-amber-700 hover:text-amber-950 p-0.5 rounded"
              aria-label="Dismiss highlight"
            >
              <IconX size={14} />
            </button>
          </div>
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0 sm:flex-wrap">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => markAll(s)}
            className={`text-xs whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 font-medium transition-colors ${STATUS_BUTTON_COLORS[s]}`}
          >
            Mark all: {s.replace("_", " ")}
          </button>
        ))}
      </div>

      <div className="card flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-auto">
          <label className="block text-sm font-medium mb-1">Add someone not on duty today</label>
          <select
            className="input w-full sm:w-auto"
            value={addingId}
            onChange={(e) => setAddingId(e.target.value)}
          >
            <option value="">Select employee...</option>
            {offDuty.map((e) => (
              <option key={e.employeeId} value={e.employeeId}>
                {e.name} ({e.role})
              </option>
            ))}
          </select>
        </div>
        <button className="btn-secondary" onClick={addOffDutyEmployee} disabled={!addingId}>
          Add
        </button>
      </div>

      <div className="card flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-sm font-medium mb-1">Filter by Role</label>
          <select className="input" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="ALL">All Roles</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Sort By</label>
          <select className="input" value={sortBy} onChange={(e) => setSortBy(e.target.value as "name" | "role")}>
            <option value="name">Name</option>
            <option value="role">Role</option>
          </select>
        </div>
      </div>

      <div className="card space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-gray-900 text-sm">Attendance List</h2>
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-medium">
              {displayRows.length}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleShowTimes}
            className={`btn text-xs !py-1.5 !px-3 font-medium border ${
              showTimes
                ? "bg-brand-soft text-brand border-brand-border hover:bg-emerald-50"
                : "bg-surface text-ink-muted border-line-strong hover:bg-slate-50"
            }`}
          >
            <IconClock size={14} />
            <span>{showTimes ? "Hide check-in / out times" : "Show check-in / out times"}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th className="min-w-[140px]">Name</th>
                <th className="min-w-[100px]">Role</th>
                <th className="min-w-[180px]">
                  <div className="flex items-center justify-between gap-2">
                    <span>Status (manual override)</span>
                    {!showTimes && (
                      <button
                        type="button"
                        onClick={toggleShowTimes}
                        className="text-xs font-medium text-brand hover:underline inline-flex items-center gap-1 shrink-0"
                        title="Expand check-in and check-out columns"
                      >
                        <IconClock size={13} />
                        <span>Times</span>
                      </button>
                    )}
                  </div>
                </th>
                {showTimes && (
                  <>
                    <th className="w-28 text-center whitespace-nowrap">Check-In</th>
                    <th className="w-28 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <span>Check-Out</span>
                        <button
                          type="button"
                          onClick={toggleShowTimes}
                          className="text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded px-1 text-xs"
                          title="Collapse check-in/out columns"
                        >
                          ◂
                        </button>
                      </div>
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={showTimes ? 5 : 3} className="text-center text-gray-400 py-6">
                    Loading...
                  </td>
                </tr>
              )}
              {!loading && displayRows.length === 0 && (
                <tr>
                  <td colSpan={showTimes ? 5 : 3} className="text-center text-gray-400 py-6">
                    No employees match this filter.
                  </td>
                </tr>
              )}
              {displayRows.map((r) => {
                const isHighlighted = r.employeeId === highlightedEmployeeId;
                return (
                  <tr
                    key={r.employeeId}
                    id={`attendance-row-${r.employeeId}`}
                    className={`transition-colors duration-200 ${
                      isHighlighted
                        ? "bg-amber-100/70 ring-2 ring-inset ring-amber-400 font-medium"
                        : "hover:bg-gray-50"
                    }`}
                  >
                    <td className="font-medium text-ink">
                      <div className="flex items-center gap-2">
                        <span>{r.name}</span>
                        {isHighlighted && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-200 text-amber-950">
                            Focused
                          </span>
                        )}
                      </div>
                    </td>
                  <td className="text-gray-600">{r.role}</td>
                  <td>
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        className={statusSelectClasses(r.status)}
                        value={r.status ?? ""}
                        onChange={(e) => setStatus(r.employeeId, e.target.value)}
                      >
                        <option value="">Unset</option>
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace("_", " ")}
                          </option>
                        ))}
                      </select>
                      {pendingByEmployee[r.employeeId] && (
                        <span className="text-xs rounded-full px-2 py-1 bg-yellow-100 text-yellow-700">
                          Pending: {pendingByEmployee[r.employeeId].replace("_", " ")}
                        </span>
                      )}
                    </div>
                  </td>
                  {showTimes && (
                    <>
                      <td className="w-28 text-center whitespace-nowrap">
                        {r.checkInTime ? (
                          <span
                            className={`inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded text-xs font-medium font-mono num ${
                              r.checkInMethod === "BIOMETRIC_MOBILE"
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                : r.checkInMethod === "PIN_MOBILE"
                                ? "bg-brand-soft text-brand border border-brand-border"
                                : "bg-slate-100 text-ink-muted border border-line"
                            }`}
                            title={
                              r.checkInMethod === "BIOMETRIC_MOBILE"
                                ? "Verified with device biometrics and GPS"
                                : r.checkInMethod === "PIN_MOBILE"
                                ? "Verified with 6-digit PIN and GPS"
                                : "Check-in"
                            }
                          >
                            <span>{formatClock(r.checkInTime)}</span>
                            {r.checkInMethod === "PIN_MOBILE" && <IconKey size={11} />}
                          </span>
                        ) : (
                          <span className="text-slate-300 font-mono text-xs">—</span>
                        )}
                      </td>
                      <td className="w-28 text-center whitespace-nowrap">
                        {r.checkOutTime ? (
                          <span
                            className={`inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded text-xs font-medium font-mono num ${
                              r.checkOutMethod === "BIOMETRIC_MOBILE"
                                ? "bg-slate-100 text-ink border border-line-strong"
                                : r.checkOutMethod === "PIN_MOBILE"
                                ? "bg-brand-soft text-brand border border-brand-border"
                                : "bg-slate-100 text-ink-muted border border-line"
                            }`}
                            title={
                              r.checkOutMethod === "BIOMETRIC_MOBILE"
                                ? "Verified with device biometrics and GPS"
                                : r.checkOutMethod === "PIN_MOBILE"
                                ? "Verified with 6-digit PIN and GPS"
                                : "Check-out"
                            }
                          >
                            <span>{formatClock(r.checkOutTime)}</span>
                            {r.checkOutMethod === "PIN_MOBILE" && <IconKey size={11} />}
                          </span>
                        ) : (
                          <span className="text-slate-300 font-mono text-xs">—</span>
                        )}
                      </td>
                    </>
                  )}
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
