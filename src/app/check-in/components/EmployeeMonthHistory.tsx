"use client";

import { useEffect, useState } from "react";
import { IconCalendar } from "@/components/ui/Icons";

type HistoryDay = {
  date: string;
  dayNum: number;
  dayOfWeek: number;
  dayLabel: string;
  status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED" | "OFF" | null;
  checkInTime: string | null;
  checkOutTime: string | null;
};

type EmployeeHistoryResponse = {
  employeeName: string;
  month: string;
  monthLabel: string;
  today: string;
  firstDayOfWeek: number;
  summary: {
    present: number;
    late: number;
    absent: number;
    excused: number;
    offDay: number;
  };
  days: HistoryDay[];
};

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function formatClock(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "—";
  }
}

function statusMeta(status: HistoryDay["status"]) {
  switch (status) {
    case "PRESENT":
      return { short: "P", label: "Present", cell: "bg-emerald-50 text-emerald-900 border-emerald-200" };
    case "LATE":
      return { short: "L", label: "Late", cell: "bg-amber-50 text-amber-900 border-amber-200" };
    case "ABSENT":
      return { short: "A", label: "Absent", cell: "bg-red-50 text-red-900 border-red-200" };
    case "EXCUSED":
      return { short: "E", label: "Excused", cell: "bg-slate-100 text-slate-800 border-slate-300" };
    case "OFF":
      return { short: "Off", label: "Off day", cell: "bg-slate-50 text-slate-400 border-line" };
    default:
      return { short: "", label: "Unmarked", cell: "bg-surface text-slate-400 border-line/70" };
  }
}

export default function EmployeeMonthHistory({
  employeeId,
  refreshKey = 0,
}: {
  employeeId: string;
  refreshKey?: number;
}) {
  const [data, setData] = useState<EmployeeHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<HistoryDay | null>(null);

  useEffect(() => {
    if (!employeeId) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setSelectedDay(null);

    fetch(`/api/check-in/history?employeeId=${encodeURIComponent(employeeId)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Unable to load attendance history.");
        }
        return res.json();
      })
      .then((json: EmployeeHistoryResponse) => {
        setData(json);
        const todayEntry = json.days.find((d) => d.date === json.today) ?? null;
        if (todayEntry && todayEntry.status) {
          setSelectedDay(todayEntry);
        }
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setError(err.message || "Unable to load attendance history.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [employeeId, refreshKey]);

  return (
    <section className="p-4 space-y-3" aria-label="Monthly attendance history">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold text-ink inline-flex items-center gap-1.5">
          <IconCalendar size={14} className="text-brand" />
          <span>Attendance history</span>
        </h2>
        <span className="text-[11px] font-mono num text-ink-muted">
          {data ? data.monthLabel : "This month"}
        </span>
      </div>

      {loading && (
        <div className="rounded border border-line bg-slate-50/70 px-3 py-4 text-center text-xs text-ink-muted">
          Loading monthly attendance...
        </div>
      )}

      {!loading && error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      {!loading && !error && data && (
        <div className="space-y-3">
          {/* Compact 4-metric summary strip */}
          <div className="grid grid-cols-4 rounded border border-line divide-x divide-line bg-slate-50/50 text-center">
            <div className="py-2 px-1">
              <p className="text-[10px] font-medium text-ink-muted">Present</p>
              <p className="text-sm font-mono num font-semibold text-emerald-800">
                {data.summary.present}
              </p>
            </div>
            <div className="py-2 px-1">
              <p className="text-[10px] font-medium text-ink-muted">Late</p>
              <p className="text-sm font-mono num font-semibold text-amber-800">
                {data.summary.late}
              </p>
            </div>
            <div className="py-2 px-1">
              <p className="text-[10px] font-medium text-ink-muted">Absent</p>
              <p className="text-sm font-mono num font-semibold text-red-800">
                {data.summary.absent}
              </p>
            </div>
            <div className="py-2 px-1">
              <p className="text-[10px] font-medium text-ink-muted">Excused</p>
              <p className="text-sm font-mono num font-semibold text-ink">
                {data.summary.excused}
              </p>
            </div>
          </div>

          {/* Compact Sun–Sat month calendar */}
          <div className="space-y-1">
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-ink-muted">
              {WEEKDAYS.map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: data.firstDayOfWeek }).map((_, i) => (
                <div key={`blank-${i}`} className="h-9" />
              ))}
              {data.days.map((day) => {
                const meta = statusMeta(day.status);
                const isToday = day.date === data.today;
                const isSelected = selectedDay?.date === day.date;
                const isFuture = day.date > data.today;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`h-9 rounded border flex flex-col items-center justify-center leading-none transition-colors ${
                      meta.cell
                    } ${isToday ? "ring-1 ring-brand font-semibold" : ""} ${
                      isSelected ? "ring-2 ring-ink" : ""
                    } ${isFuture && !day.status ? "opacity-50" : ""}`}
                    title={`${day.date}: ${meta.label}`}
                  >
                    <span className="text-[10px] font-mono num">{day.dayNum}</span>
                    {meta.short && (
                      <span className="text-[9px] font-semibold mt-0.5">{meta.short}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected day detail strip */}
          {selectedDay && (
            <div className="rounded border border-line bg-slate-50/70 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono num font-medium text-ink">{selectedDay.date}</span>
                <span className="text-ink-muted"> ({selectedDay.dayLabel}) · </span>
                <span className="font-semibold text-ink">{statusMeta(selectedDay.status).label}</span>
              </div>
              {(selectedDay.checkInTime || selectedDay.checkOutTime) && (
                <div className="font-mono num text-[11px] text-ink-muted">
                  In {formatClock(selectedDay.checkInTime)} · Out {formatClock(selectedDay.checkOutTime)}
                </div>
              )}
            </div>
          )}

          {/* Compact legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-emerald-200 border border-emerald-300" /> P Present
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-amber-200 border border-amber-300" /> L Late
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-red-200 border border-red-300" /> A Absent
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-slate-200 border border-slate-300" /> E Excused
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-slate-100 border border-line" /> Off
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
