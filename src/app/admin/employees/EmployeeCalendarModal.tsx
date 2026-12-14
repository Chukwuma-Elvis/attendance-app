"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { IconAlertTriangle, IconCalendar, IconCalendarRange, IconClock, IconFingerprint, IconKey, IconSettings, IconShieldCheck } from "@/components/ui/Icons";

type Employee = {
  id: string;
  name: string;
  role: string;
  active: boolean;
  workingDays: number[];
  biometricResetRequested?: boolean;
  biometricResetAllowed?: boolean;
  customCheckInStartTime?: string | null;
  customCheckInCutoffTime?: string | null;
  customCheckInEndTime?: string | null;
  customCheckOutStartTime?: string | null;
  customCheckOutEndTime?: string | null;
  pinCheckInAllowed?: boolean;
  hasPinSet?: boolean;
  activeSchedule?: {
    id: string;
    name: string;
    validFrom: string;
    validTo: string;
    workingDays: number[];
  } | null;
  department?: {
    checkInStartTime?: string;
    checkInCutoffTime?: string;
    checkInEndTime?: string;
    checkOutStartTime?: string;
    checkOutEndTime?: string;
  };
  _count?: {
    biometricCredentials: number;
  };
};

type AttendanceRecord = {
  id: string;
  date: string; // YYYY-MM-DD
  status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED" | "OFF_DAY";
  note: string | null;
};

type InfractionRecord = {
  id: string;
  date: string; // YYYY-MM-DD
  type: "MINOR" | "MAJOR" | "MISCELLANEOUS";
  description: string | null;
  amount: number;
};

type PenaltyRule = {
  key: string;
  label: string;
  amount: number;
};

type DayCell = {
  dateStr: string; // YYYY-MM-DD
  dayNumber: number;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  isWorkingDay: boolean;
  status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED" | "OFF" | "UNSET";
  attendanceRecord?: AttendanceRecord;
  infractions: InfractionRecord[];
  isToday: boolean;
  isFuture: boolean;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const DAYS_SCHEDULE = [
  { n: 0, label: "Sun" },
  { n: 1, label: "Mon" },
  { n: 2, label: "Tue" },
  { n: 3, label: "Wed" },
  { n: 4, label: "Thu" },
  { n: 5, label: "Fri" },
  { n: 6, label: "Sat" },
];

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(n);
}

function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function EmployeeCalendarModal({
  employee,
  onClose,
  onEmployeeUpdated,
}: {
  employee: Employee;
  onClose: () => void;
  onEmployeeUpdated: () => void;
}) {
  const todayISO = getTodayISO();
  const initialMonth = todayISO.slice(0, 7); // "YYYY-MM"

  const [activeTab, setActiveTab] = useState<"calendar" | "settings">("calendar");
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const [loading, setLoading] = useState(true);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [infractions, setInfractions] = useState<InfractionRecord[]>([]);
  const [penaltyRules, setPenaltyRules] = useState<PenaltyRule[]>([]);
  const [selectedDay, setSelectedDay] = useState<DayCell | null>(null);

  // Settings & Schedule edit state
  const [nameDraft, setNameDraft] = useState(employee.name);
  const [roleDraft, setRoleDraft] = useState(employee.role);
  const [savingDetails, setSavingDetails] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Custom shift timings state
  const [deptDefaults, setDeptDefaults] = useState<{
    checkInStartTime?: string;
    checkInCutoffTime?: string;
    checkInEndTime?: string;
    checkOutStartTime?: string;
    checkOutEndTime?: string;
  } | null>(employee.department || null);

  const [customInStart, setCustomInStart] = useState(employee.customCheckInStartTime ?? "");
  const [customInCutoff, setCustomInCutoff] = useState(employee.customCheckInCutoffTime ?? "");
  const [customInEnd, setCustomInEnd] = useState(employee.customCheckInEndTime ?? "");
  const [customOutStart, setCustomOutStart] = useState(employee.customCheckOutStartTime ?? "");
  const [customOutEnd, setCustomOutEnd] = useState(employee.customCheckOutEndTime ?? "");

  const [savingShifts, setSavingShifts] = useState(false);
  const [shiftMsg, setShiftMsg] = useState<string | null>(null);

  // PIN check-in state
  const [pinAllowed, setPinAllowed] = useState(Boolean(employee.pinCheckInAllowed));
  const [hasPinSet, setHasPinSet] = useState(Boolean(employee.hasPinSet));
  const [pinDraft, setPinDraft] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [pinMsg, setPinMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Fetch monthly attendance and infractions for the employee
  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetch(`/api/employees/${employee.id}?month=${selectedMonth}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data) {
          setAttendance(data.attendance ?? []);
          setInfractions(data.infractions ?? []);
          setPenaltyRules(data.penaltyRules ?? []);
          if (data.employee) {
            if (data.employee.department) {
              setDeptDefaults(data.employee.department);
            }
            if (data.employee.customCheckInStartTime !== undefined) {
              setCustomInStart(data.employee.customCheckInStartTime ?? "");
            }
            if (data.employee.customCheckInCutoffTime !== undefined) {
              setCustomInCutoff(data.employee.customCheckInCutoffTime ?? "");
            }
            if (data.employee.customCheckInEndTime !== undefined) {
              setCustomInEnd(data.employee.customCheckInEndTime ?? "");
            }
            if (data.employee.customCheckOutStartTime !== undefined) {
              setCustomOutStart(data.employee.customCheckOutStartTime ?? "");
            }
            if (data.employee.customCheckOutEndTime !== undefined) {
              setCustomOutEnd(data.employee.customCheckOutEndTime ?? "");
            }
            if (data.employee.pinCheckInAllowed !== undefined) {
              setPinAllowed(Boolean(data.employee.pinCheckInAllowed));
            }
            if (data.employee.hasPinSet !== undefined) {
              setHasPinSet(Boolean(data.employee.hasPinSet));
            }
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [employee.id, selectedMonth]);

  // Navigate months
  function prevMonth() {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 2, 1));
    setSelectedMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
    setSelectedDay(null);
  }

  function nextMonth() {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(Date.UTC(y, m, 1));
    setSelectedMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
    setSelectedDay(null);
  }

  // Parse current selected year and month
  const [yearNum, monthNum] = selectedMonth.split("-").map(Number);
  const monthName = MONTH_NAMES[monthNum - 1] ?? "";

  // Build calendar days
  const firstDayOfWeek = new Date(Date.UTC(yearNum, monthNum - 1, 1)).getUTCDay(); // 0 = Sun
  const totalDaysInMonth = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();

  const attendanceMap = new Map<string, AttendanceRecord>(
    attendance.map((a) => [a.date, a])
  );

  const infractionsMap = new Map<string, InfractionRecord[]>();
  for (const inf of infractions) {
    const list = infractionsMap.get(inf.date) ?? [];
    list.push(inf);
    infractionsMap.set(inf.date, list);
  }

  const calendarDays: DayCell[] = [];
  for (let day = 1; day <= totalDaysInMonth; day++) {
    const dateStr = `${yearNum}-${String(monthNum).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dayOfWeek = (firstDayOfWeek + day - 1) % 7;
    const effectiveWorkingDays =
      employee.activeSchedule &&
      dateStr >= employee.activeSchedule.validFrom &&
      dateStr <= employee.activeSchedule.validTo
        ? employee.activeSchedule.workingDays
        : employee.workingDays;
    const isWorkingDay = effectiveWorkingDays.includes(dayOfWeek);
    const att = attendanceMap.get(dateStr);
    const dayInfractions = infractionsMap.get(dateStr) ?? [];

    let status: DayCell["status"] = "UNSET";
    if (att) {
      if (att.status === "OFF_DAY") {
        status = "OFF";
      } else {
        status = att.status;
      }
    } else if (!isWorkingDay) {
      // Not on working roster and not recorded otherwise -> off day!
      status = "OFF";
    }

    const isToday = dateStr === todayISO;
    const isFuture = dateStr > todayISO;

    calendarDays.push({
      dateStr,
      dayNumber: day,
      dayOfWeek,
      isWorkingDay,
      status,
      attendanceRecord: att,
      infractions: dayInfractions,
      isToday,
      isFuture,
    });
  }

  // Monthly stats calculations
  const presentCount = calendarDays.filter((d) => d.status === "PRESENT").length;
  const lateCount = calendarDays.filter((d) => d.status === "LATE").length;
  const absentCount = calendarDays.filter((d) => d.status === "ABSENT").length;
  const excusedCount = calendarDays.filter((d) => d.status === "EXCUSED").length;
  const offCount = calendarDays.filter((d) => d.status === "OFF").length;
  const totalInfractions = infractions.length;

  const ruleMap = Object.fromEntries(penaltyRules.map((r) => [r.key, r.amount]));
  const cashFromAttendance =
    lateCount * (ruleMap.LATE ?? 10000) + absentCount * (ruleMap.ABSENT ?? 50000);
  const cashFromInfractions = infractions.reduce((sum, i) => sum + i.amount, 0);
  const totalDeductions = cashFromAttendance + cashFromInfractions;

  const markedDutyDays = presentCount + lateCount + absentCount;
  const attendanceRate = markedDutyDays > 0 ? Math.round((presentCount / markedDutyDays) * 100) : null;

  // Settings handlers
  async function saveDetails() {
    if (!nameDraft.trim() || !roleDraft.trim()) return;
    setSavingDetails(true);
    await fetch(`/api/employees/${employee.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nameDraft.trim(), role: roleDraft.trim() }),
    });
    setSavingDetails(false);
    onEmployeeUpdated();
  }

  async function toggleActive() {
    await fetch(`/api/employees/${employee.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !employee.active }),
    });
    onEmployeeUpdated();
  }

  async function toggleWorkingDay(day: number) {
    const workingDays = employee.workingDays.includes(day)
      ? employee.workingDays.filter((d) => d !== day)
      : [...employee.workingDays, day].sort();
    await fetch(`/api/employees/${employee.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workingDays }),
    });
    onEmployeeUpdated();
  }

  async function saveCustomShifts() {
    setSavingShifts(true);
    setShiftMsg(null);
    try {
      const res = await fetch(`/api/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customCheckInStartTime: customInStart.trim() || null,
          customCheckInCutoffTime: customInCutoff.trim() || null,
          customCheckInEndTime: customInEnd.trim() || null,
          customCheckOutStartTime: customOutStart.trim() || null,
          customCheckOutEndTime: customOutEnd.trim() || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to save shift timings.");
      setShiftMsg("Personalized shift timings saved successfully! ✓");
      onEmployeeUpdated();
      setTimeout(() => setShiftMsg(null), 3500);
    } catch (err: any) {
      alert(err.message || "Failed to save shift timings.");
    } finally {
      setSavingShifts(false);
    }
  }

  async function resetToDefaults() {
    setCustomInStart("");
    setCustomInCutoff("");
    setCustomInEnd("");
    setCustomOutStart("");
    setCustomOutEnd("");
    setSavingShifts(true);
    setShiftMsg(null);
    try {
      const res = await fetch(`/api/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customCheckInStartTime: null,
          customCheckInCutoffTime: null,
          customCheckInEndTime: null,
          customCheckOutStartTime: null,
          customCheckOutEndTime: null,
        }),
      });
      if (!res.ok) throw new Error("Failed to reset shift timings.");
      setShiftMsg("Reset to department general shift timings! ✓");
      onEmployeeUpdated();
      setTimeout(() => setShiftMsg(null), 3500);
    } catch (err: any) {
      alert(err.message || "Failed to reset shift timings.");
    } finally {
      setSavingShifts(false);
    }
  }

  function generateRandomPin() {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setPinDraft(code);
    setShowPin(true);
    setPinMsg(null);
  }

  async function savePin() {
    const cleaned = pinDraft.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setPinMsg({ type: "error", text: "PIN must be exactly 6 digits." });
      return;
    }
    setSavingPin(true);
    setPinMsg(null);
    try {
      const res = await fetch(`/api/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: cleaned, pinCheckInAllowed: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save PIN.");
      setHasPinSet(true);
      setPinAllowed(true);
      setPinDraft("");
      setShowPin(false);
      setPinMsg({ type: "success", text: "6-digit PIN saved and enabled for check-in! ✓" });
      onEmployeeUpdated();
      setTimeout(() => setPinMsg(null), 4000);
    } catch (err: any) {
      setPinMsg({ type: "error", text: err.message || "Failed to save PIN." });
    } finally {
      setSavingPin(false);
    }
  }

  async function togglePinAllowed() {
    setSavingPin(true);
    setPinMsg(null);
    try {
      const nextAllowed = !pinAllowed;
      const res = await fetch(`/api/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinCheckInAllowed: nextAllowed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update PIN permission.");
      setPinAllowed(nextAllowed);
      setPinMsg({
        type: "success",
        text: nextAllowed ? "PIN check-in permitted! ✓" : "PIN check-in disabled for this employee. ✓",
      });
      onEmployeeUpdated();
      setTimeout(() => setPinMsg(null), 3500);
    } catch (err: any) {
      setPinMsg({ type: "error", text: err.message || "Failed to update PIN status." });
    } finally {
      setSavingPin(false);
    }
  }

  async function clearPin() {
    const confirmed = window.confirm(
      `Remove PIN for ${employee.name}? They will no longer be able to check in using a PIN.`
    );
    if (!confirmed) return;
    setSavingPin(true);
    setPinMsg(null);
    try {
      const res = await fetch(`/api/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearPin: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to clear PIN.");
      setHasPinSet(false);
      setPinAllowed(false);
      setPinDraft("");
      setPinMsg({ type: "success", text: "PIN successfully removed. ✓" });
      onEmployeeUpdated();
      setTimeout(() => setPinMsg(null), 3500);
    } catch (err: any) {
      setPinMsg({ type: "error", text: err.message || "Failed to clear PIN." });
    } finally {
      setSavingPin(false);
    }
  }

  const [biometricActionLoading, setBiometricActionLoading] = useState(false);
  const [biometricActionMsg, setBiometricActionMsg] = useState<string | null>(null);

  async function handleBiometricAction(action: "ALLOW_RESET" | "REVOKE" | "REJECT_RESET") {
    if (action === "REVOKE") {
      const confirmed = window.confirm(
        `Revoke and clear biometric enrollment for ${employee.name}? They will need to perform initial device setup again.`
      );
      if (!confirmed) return;
    }
    setBiometricActionLoading(true);
    setBiometricActionMsg(null);
    try {
      const res = await fetch(`/api/employees/${employee.id}/biometrics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed.");
      setBiometricActionMsg(data.message);
      onEmployeeUpdated();
      setTimeout(() => setBiometricActionMsg(null), 4000);
    } catch (err: any) {
      alert(err.message || "Failed to update biometric status.");
    } finally {
      setBiometricActionLoading(false);
    }
  }

  async function deleteEmployee() {
    const confirmed = window.confirm(
      `Delete ${employee.name}? This permanently removes their attendance history, infractions, and schedule. This cannot be undone.`
    );
    if (!confirmed) return;
    setDeleting(true);
    await fetch(`/api/employees/${employee.id}`, { method: "DELETE" });
    setDeleting(false);
    onClose();
    onEmployeeUpdated();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-950/50" onClick={onClose} />

      {/* Modal Dialog */}
      <div className="relative bg-surface border border-line rounded-md shadow-xl w-full max-w-2xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between gap-3 p-4 sm:p-5 border-b border-line bg-surface shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-semibold text-ink truncate">{employee.name}</h2>
              <span
                className={`text-xs font-medium rounded px-2 py-0.5 border ${
                  employee.active
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-slate-100 text-ink-muted border-line"
                }`}
              >
                {employee.active ? "Active" : "Inactive"}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted truncate">{employee.role}</p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close"
            className="text-ink-muted hover:text-ink hover:bg-slate-100 rounded p-1.5 transition text-2xl leading-none"
          >
            &times;
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-line px-3 sm:px-5 bg-slate-50/70 shrink-0 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab("calendar")}
            className={`py-2.5 px-3 sm:px-4 text-xs sm:text-sm font-medium border-b-2 transition -mb-px flex items-center gap-1.5 shrink-0 ${
              activeTab === "calendar"
                ? "border-brand text-brand font-semibold"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            <IconCalendar size={14} />
            <span>Monthly summary</span>
          </button>
          <button
            onClick={() => setActiveTab("settings")}
            className={`py-2.5 px-3 sm:px-4 text-xs sm:text-sm font-medium border-b-2 transition -mb-px flex items-center gap-1.5 shrink-0 ${
              activeTab === "settings"
                ? "border-brand text-brand font-semibold"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            <IconSettings size={14} />
            <span>Profile &amp; schedule</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-3.5 sm:p-5 overflow-y-auto overscroll-contain space-y-4 sm:space-y-5 flex-1">
          {activeTab === "calendar" && (
            <>
              {/* Month Navigation & Selector */}
              <div className="flex items-center justify-between gap-2 flex-wrap bg-gray-50 p-3 rounded-xl border border-gray-200">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={prevMonth}
                    aria-label="Previous month"
                    className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-100 shadow-sm transition"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  <span className="font-bold text-gray-900 text-base sm:text-lg min-w-[140px] text-center">
                    {monthName} {yearNum}
                  </span>
                  <button
                    onClick={nextMonth}
                    aria-label="Next month"
                    className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-100 shadow-sm transition"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => {
                      if (e.target.value) {
                        setSelectedMonth(e.target.value);
                        setSelectedDay(null);
                      }
                    }}
                    className="input !py-1 !px-2.5 text-xs font-medium"
                  />
                  {selectedMonth !== initialMonth && (
                    <button
                      onClick={() => {
                        setSelectedMonth(initialMonth);
                        setSelectedDay(null);
                      }}
                      className="text-xs text-brand hover:underline font-medium"
                    >
                      Current Month
                    </button>
                  )}

                  {/* Export Options: Excel or PDF */}
                  <div className="flex items-center gap-1.5 pl-1 sm:pl-2 border-l border-gray-200">
                    <span className="text-xs font-medium text-ink-muted hidden sm:inline">
                      Export:
                    </span>
                    <a
                      href={`/api/export/employee-calendar?employeeId=${employee.id}&month=${selectedMonth}&format=excel`}
                      download
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg shadow-2xs transition"
                      title="Export calendar as Excel worksheet (.xlsx)"
                    >
                      <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      <span>Excel</span>
                    </a>
                    <a
                      href={`/api/export/employee-calendar?employeeId=${employee.id}&month=${selectedMonth}&format=pdf`}
                      download
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-300 rounded-lg shadow-2xs transition"
                      title="Export calendar as PDF document (.pdf)"
                    >
                      <svg className="w-3.5 h-3.5 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <span>PDF</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Monthly Stats Strip */}
              <div className="metric-strip grid-cols-2 sm:grid-cols-5">
                <div className="p-2.5 sm:p-3">
                  <p className="text-xs text-ink-muted font-medium">Present</p>
                  <p className="text-lg sm:text-xl font-semibold font-mono num text-emerald-800">{presentCount}</p>
                  <p className="text-[10px] text-ink-subtle num">
                    {attendanceRate !== null ? `${attendanceRate}% rate` : "No records"}
                  </p>
                </div>

                <div className="p-2.5 sm:p-3">
                  <p className="text-xs text-ink-muted font-medium">Late</p>
                  <p className="text-lg sm:text-xl font-semibold font-mono num text-amber-800">{lateCount}</p>
                  <p className="text-[10px] text-ink-subtle">Days late</p>
                </div>

                <div className="p-2.5 sm:p-3">
                  <p className="text-xs text-ink-muted font-medium">Absent</p>
                  <p className="text-lg sm:text-xl font-semibold font-mono num text-red-800">{absentCount}</p>
                  <p className="text-[10px] text-ink-subtle">Days absent</p>
                </div>

                <div className="p-2.5 sm:p-3">
                  <p className="text-xs text-ink-muted font-medium">Excused</p>
                  <p className="text-lg sm:text-xl font-semibold font-mono num text-ink">{excusedCount}</p>
                  <p className="text-[10px] text-ink-subtle">Excused leave</p>
                </div>

                <div className="p-2.5 sm:p-3 col-span-2 sm:col-span-1">
                  <p className="text-xs text-ink-muted font-medium">Off days</p>
                  <p className="text-lg sm:text-xl font-semibold font-mono num text-ink-muted">{offCount}</p>
                  <p className="text-[10px] text-ink-subtle">Rest days</p>
                </div>
              </div>

              {/* Deductions banner if any */}
              {totalDeductions > 0 && (
                <div className="flex items-center justify-between bg-red-50 border border-red-200 rounded px-3.5 py-2 text-xs text-red-900">
                  <div className="flex items-center gap-1.5 font-medium">
                    <IconAlertTriangle size={14} className="text-red-700" />
                    <span>Deductions this month:</span>
                    <span className="font-mono num font-semibold">{formatCurrency(totalDeductions)}</span>
                  </div>
                  {totalInfractions > 0 && (
                    <span className="text-red-800 num">
                      ({totalInfractions} infraction{totalInfractions > 1 ? "s" : ""})
                    </span>
                  )}
                </div>
              )}

              {/* Calendar Grid */}
              <div className="border border-line rounded-md overflow-hidden bg-surface">
                {/* Weekday headers */}
                <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50/80 text-center text-xs font-semibold text-gray-600 py-2">
                  {WEEKDAYS.map((w, idx) => (
                    <div key={w} className={idx === 0 || idx === 6 ? "text-gray-400" : ""}>
                      {w}
                    </div>
                  ))}
                </div>

                {/* Day cells */}
                <div className="grid grid-cols-7 gap-px bg-gray-200">
                  {/* Leading blanks for offset */}
                  {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                    <div key={`blank-${i}`} className="bg-gray-50/40 min-h-[50px] sm:min-h-[64px]" />
                  ))}

                  {/* Month days */}
                  {calendarDays.map((day) => {
                    const isSelected = selectedDay?.dateStr === day.dateStr;

                    // Color coding styling
                    let cellBg = "bg-white hover:bg-gray-50";
                    let badgeClass = "";
                    let label = "";

                    if (day.status === "OFF") {
                      // Off day marked in GREY as requested
                      cellBg = "bg-gray-100/90 text-gray-400 hover:bg-gray-200/70";
                      badgeClass = "bg-gray-200/90 text-gray-600 border border-gray-300";
                      label = "Off";
                    } else if (day.status === "PRESENT") {
                      cellBg = "bg-emerald-50 text-emerald-900 hover:bg-emerald-100/70";
                      badgeClass = "bg-emerald-100 text-emerald-800 border border-emerald-300";
                      label = "Present";
                    } else if (day.status === "LATE") {
                      cellBg = "bg-amber-50 text-amber-900 hover:bg-amber-100/70";
                      badgeClass = "bg-amber-100 text-amber-800 border border-amber-300";
                      label = "Late";
                    } else if (day.status === "ABSENT") {
                      cellBg = "bg-rose-50 text-rose-900 hover:bg-rose-100/70";
                      badgeClass = "bg-rose-100 text-rose-800 border border-rose-300";
                      label = "Absent";
                    } else if (day.status === "EXCUSED") {
                      cellBg = "bg-slate-100/80 text-ink hover:bg-slate-200/70";
                      badgeClass = "bg-slate-200 text-slate-800 border border-slate-300";
                      label = "Excused";
                    } else if (day.isWorkingDay && !day.isFuture) {
                      // Unrecorded past working day
                      cellBg = "bg-white text-gray-600 hover:bg-gray-50";
                      badgeClass = "bg-gray-50 text-gray-400 border border-gray-200";
                      label = "Unset";
                    }

                    return (
                      <button
                        key={day.dateStr}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        className={`min-h-[50px] sm:min-h-[64px] p-1 sm:p-1.5 flex flex-col justify-between text-left transition relative ${cellBg} ${
                          isSelected ? "ring-2 ring-brand z-10" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span
                            className={`text-[11px] sm:text-xs font-semibold rounded-full w-4.5 h-4.5 sm:w-5 sm:h-5 flex items-center justify-center ${
                              day.isToday
                                ? "bg-brand text-white font-bold"
                                : day.status === "OFF"
                                ? "text-gray-400"
                                : "text-gray-700"
                            }`}
                          >
                            {day.dayNumber}
                          </span>

                          {/* Infraction indicator dot/badge */}
                          {day.infractions.length > 0 && (
                            <span
                              title={`${day.infractions.length} infraction(s)`}
                              className="text-[9px] sm:text-[10px] font-bold text-white bg-red-600 rounded-full w-3 sm:w-3.5 h-3 sm:h-3.5 flex items-center justify-center shrink-0 shadow-sm"
                            >
                              !
                            </span>
                          )}
                        </div>

                        {/* Status Label Badge */}
                        {label && (
                          <div className="mt-0.5 sm:mt-1 flex items-center">
                            <span
                              className={`text-[8px] sm:text-[10px] font-semibold px-0.5 sm:px-1.5 py-0.5 rounded leading-none truncate max-w-full ${badgeClass}`}
                            >
                              {label}
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Day Inspector card if a day is clicked */}
              {selectedDay && (
                <div className="bg-slate-50 border border-line rounded p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between font-semibold text-ink">
                    <span>
                      {new Date(`${selectedDay.dateStr}T00:00:00Z`).toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        timeZone: "UTC",
                      })}
                    </span>
                    <button
                      onClick={() => setSelectedDay(null)}
                      className="text-ink-muted hover:text-ink text-sm leading-none"
                    >
                      &times;
                    </button>
                  </div>

                  <div className="text-gray-700 flex items-center gap-2 flex-wrap">
                    <span>
                      Status:{" "}
                      <strong className="text-gray-900">
                        {selectedDay.status === "OFF"
                          ? "Off Day (Rest Day)"
                          : selectedDay.status === "UNSET"
                          ? "Unset (Not Marked)"
                          : selectedDay.status}
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      Schedule:{" "}
                      {selectedDay.isWorkingDay ? "Scheduled Work Day" : "Regular Non-Working Day"}
                    </span>
                  </div>

                  {selectedDay.attendanceRecord?.note && (
                    <p className="text-gray-600 italic">
                      Note: &ldquo;{selectedDay.attendanceRecord.note}&rdquo;
                    </p>
                  )}

                  {selectedDay.infractions.length > 0 && (
                    <div className="mt-1 pt-1 border-t border-blue-200/60 space-y-1">
                      <p className="font-semibold text-red-700">Infractions on this date:</p>
                      {selectedDay.infractions.map((inf) => (
                        <div key={inf.id} className="text-red-900 flex justify-between">
                          <span>
                            • {inf.type} {inf.description ? `(${inf.description})` : ""}
                          </span>
                          <span className="font-medium">{formatCurrency(inf.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Color Code Legend */}
              <div className="bg-slate-50 border border-line rounded p-3">
                <p className="text-xs font-medium text-ink-muted mb-2">
                  Legend
                </p>
                <div className="flex items-center gap-3 flex-wrap text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300 shrink-0" />
                    <span className="text-ink">Present</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-amber-100 border border-amber-300 shrink-0" />
                    <span className="text-ink">Late</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-red-100 border border-red-300 shrink-0" />
                    <span className="text-ink">Absent</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-slate-200 border border-slate-300 shrink-0" />
                    <span className="text-ink">Excused</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-slate-100 border border-line-strong shrink-0" />
                    <span className="text-ink-muted">Off day</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-700 shrink-0" />
                    <span className="text-ink">Infraction</span>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === "settings" && (
            <div className="space-y-6 animate-in fade-in duration-100">
              {/* Edit Details */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-900">Employee Details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Full Name</label>
                    <input
                      className="input w-full"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Role / Position</label>
                    <input
                      className="input w-full"
                      value={roleDraft}
                      onChange={(e) => setRoleDraft(e.target.value)}
                    />
                  </div>
                </div>
                {(() => {
                  const hasDetailsChanged =
                    (nameDraft.trim() !== employee.name || roleDraft.trim() !== employee.role) &&
                    Boolean(nameDraft.trim()) &&
                    Boolean(roleDraft.trim());
                  return (
                    <button
                      onClick={saveDetails}
                      disabled={savingDetails || !hasDetailsChanged}
                      className="btn-primary text-xs"
                    >
                      {savingDetails ? "Saving..." : "Save Details"}
                    </button>
                  );
                })()}
              </div>

              {/* Weekly Working Days Schedule */}
              <div className="space-y-2 pt-4 border-t border-line">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-ink">Weekly working days schedule</h3>
                  <Link
                    href="/admin/schedule"
                    className="text-xs font-medium text-brand hover:underline inline-flex items-center gap-1"
                  >
                    <IconCalendarRange size={13} />
                    <span>Open schedule builder</span>
                  </Link>
                </div>

                {employee.activeSchedule && (
                  <div className="rounded border border-brand-border bg-brand-soft p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-semibold text-ink">
                        Active roster: {employee.activeSchedule.name}
                      </span>
                      <span className="font-mono num text-[11px] text-brand font-medium">
                        {employee.activeSchedule.validFrom} to {employee.activeSchedule.validTo}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-muted">
                      Active days:{" "}
                      <span className="font-medium text-ink">
                        {employee.activeSchedule.workingDays.length > 0
                          ? DAYS_SCHEDULE.filter((d) =>
                              employee.activeSchedule!.workingDays.includes(d.n)
                            )
                              .map((d) => d.label)
                              .join(", ")
                          : "No days assigned (all off)"}
                      </span>
                      . Reverts to base working days below after{" "}
                      <span className="font-mono num">{employee.activeSchedule.validTo}</span>.
                    </p>
                  </div>
                )}

                <p className="text-xs text-ink-muted">
                  Base working days (used whenever no time-bound roster from the Schedule Builder is active).
                </p>
                <div className="flex gap-1.5 flex-wrap pt-1">
                  {DAYS_SCHEDULE.map((d) => {
                    const isScheduled = employee.workingDays.includes(d.n);
                    return (
                      <button
                        key={d.n}
                        type="button"
                        onClick={() => toggleWorkingDay(d.n)}
                        className={`text-xs font-medium rounded-lg px-3 py-1.5 border transition ${
                          isScheduled
                            ? "bg-brand text-white border-brand shadow-sm"
                            : "bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200"
                        }`}
                      >
                        {d.label} {isScheduled ? "✓" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Shift Timings (Individual Employee Overrides) */}
              <div className="space-y-3 pt-4 border-t border-line">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
                    <IconClock size={15} className="text-brand" />
                    <span>Custom shift timings (optional)</span>
                  </h3>
                  {Boolean(customInStart || customInCutoff || customInEnd || customOutStart || customOutEnd) && (
                    <span className="text-[11px] px-2 py-0.5 rounded font-medium bg-brand-soft text-brand border border-brand-border">
                      Custom hours active
                    </span>
                  )}
                </div>

                <p className="text-xs text-gray-500">
                  Override the department&apos;s standard shift hours for this employee. Leave blank to inherit the general shift timings.
                </p>

                {shiftMsg && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs border border-emerald-200">
                    {shiftMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Check-In Opens
                    </label>
                    <input
                      type="time"
                      className="input w-full text-xs"
                      value={customInStart}
                      onChange={(e) => setCustomInStart(e.target.value)}
                    />
                    <span className="text-[10px] text-gray-400">
                      General: {deptDefaults?.checkInStartTime || "07:00"}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-amber-800 mb-1">
                      On-Time Cutoff
                    </label>
                    <input
                      type="time"
                      className="input w-full text-xs border-amber-300 bg-amber-50/20 font-bold"
                      value={customInCutoff}
                      onChange={(e) => setCustomInCutoff(e.target.value)}
                    />
                    <span className="text-[10px] text-amber-700">
                      General: {deptDefaults?.checkInCutoffTime || "09:15"}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Check-In Closes
                    </label>
                    <input
                      type="time"
                      className="input w-full text-xs"
                      value={customInEnd}
                      onChange={(e) => setCustomInEnd(e.target.value)}
                    />
                    <span className="text-[10px] text-gray-400">
                      General: {deptDefaults?.checkInEndTime || "13:00"}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Check-Out Opens
                    </label>
                    <input
                      type="time"
                      className="input w-full text-xs"
                      value={customOutStart}
                      onChange={(e) => setCustomOutStart(e.target.value)}
                    />
                    <span className="text-[10px] text-gray-400">
                      General: {deptDefaults?.checkOutStartTime || "16:30"}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Check-Out Closes
                    </label>
                    <input
                      type="time"
                      className="input w-full text-xs"
                      value={customOutEnd}
                      onChange={(e) => setCustomOutEnd(e.target.value)}
                    />
                    <span className="text-[10px] text-gray-400">
                      General: {deptDefaults?.checkOutEndTime || "21:00"}
                    </span>
                  </div>
                </div>

                {(() => {
                  const hasCustomShiftChanges =
                    customInStart !== (employee.customCheckInStartTime || "") ||
                    customInCutoff !== (employee.customCheckInCutoffTime || "") ||
                    customInEnd !== (employee.customCheckInEndTime || "") ||
                    customOutStart !== (employee.customCheckOutStartTime || "") ||
                    customOutEnd !== (employee.customCheckOutEndTime || "");
                  return (
                    <div className="flex items-center gap-2 pt-1 flex-wrap">
                      <button
                        type="button"
                        onClick={saveCustomShifts}
                        disabled={savingShifts || !hasCustomShiftChanges}
                        className="btn-primary text-xs !py-1.5"
                      >
                        {savingShifts ? "Saving..." : "Save Custom Shift Hours"}
                      </button>
                      {Boolean(customInStart || customInCutoff || customInEnd || customOutStart || customOutEnd) && (
                        <button
                          type="button"
                          onClick={resetToDefaults}
                          disabled={savingShifts}
                          className="btn-secondary text-xs !py-1.5 text-gray-600 hover:text-red-600"
                        >
                          Reset to General Defaults
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Biometric Device Security & Authorization */}
              <div className="pt-4 border-t border-line space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
                    <IconFingerprint size={15} className="text-brand" />
                    <span>Mobile biometrics &amp; device lock</span>
                  </h3>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded font-medium border ${
                      (employee._count?.biometricCredentials ?? 0) > 0
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : "bg-slate-100 text-ink-muted border-line"
                    }`}
                  >
                    {(employee._count?.biometricCredentials ?? 0) > 0
                      ? "Device paired"
                      : "Not enrolled"}
                  </span>
                </div>

                <p className="text-xs text-ink-muted">
                  Employees cannot change their registered biometric device without administrator authorization.
                </p>

                {biometricActionMsg && (
                  <div className="p-2.5 rounded bg-emerald-50 text-emerald-900 text-xs border border-emerald-200">
                    {biometricActionMsg}
                  </div>
                )}

                {employee.biometricResetRequested && (
                  <div className="bg-amber-50 border border-amber-200 rounded p-3 text-xs space-y-2">
                    <p className="font-semibold text-amber-900 flex items-center gap-1.5">
                      <IconClock size={14} />
                      <span>Biometric device change requested</span>
                    </p>
                    <p className="text-[11px] text-amber-800">
                      {employee.name} requested permission to register a new phone or device.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleBiometricAction("ALLOW_RESET")}
                        disabled={biometricActionLoading}
                        className="btn-primary text-xs py-1.5"
                      >
                        Approve device change
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBiometricAction("REJECT_RESET")}
                        disabled={biometricActionLoading}
                        className="btn-secondary text-xs py-1.5"
                      >
                        Reject request
                      </button>
                    </div>
                  </div>
                )}

                {employee.biometricResetAllowed && !employee.biometricResetRequested && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded p-3 text-xs space-y-1">
                    <p className="font-semibold text-emerald-900 flex items-center gap-1.5">
                      <IconShieldCheck size={14} className="text-signal-okText" />
                      <span>Reset permission granted</span>
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      {employee.name} is authorized to pair a new device from the check-in portal. The lock reactivates once paired.
                    </p>
                  </div>
                )}

                {(employee._count?.biometricCredentials ?? 0) > 0 && (
                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    {!employee.biometricResetAllowed && !employee.biometricResetRequested && (
                      <button
                        type="button"
                        onClick={() => handleBiometricAction("ALLOW_RESET")}
                        disabled={biometricActionLoading}
                        className="btn-secondary text-xs py-1.5"
                      >
                        <IconShieldCheck size={14} />
                        <span>Allow biometric re-registration</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleBiometricAction("REVOKE")}
                      disabled={biometricActionLoading}
                      className="text-xs text-red-700 hover:text-red-800 hover:underline px-2 py-1 font-medium"
                    >
                      Revoke &amp; clear biometrics
                    </button>
                  </div>
                )}
              </div>

              {/* 6-Digit PIN Check-In Section */}
              <div className="pt-4 border-t border-line space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
                    <IconKey size={15} className="text-brand" />
                    <span>6-digit PIN check-in</span>
                  </h3>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded font-medium border ${
                      pinAllowed && hasPinSet
                        ? "bg-brand-soft text-brand border-brand-border"
                        : hasPinSet
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : "bg-slate-100 text-ink-muted border-line"
                    }`}
                  >
                    {pinAllowed && hasPinSet
                      ? "PIN active"
                      : hasPinSet
                      ? "PIN disabled"
                      : "No PIN configured"}
                  </span>
                </div>

                <p className="text-xs text-ink-muted">
                  Allow this employee to check in using a 6-digit PIN instead of biometrics. GPS geofencing and shift windows remain enforced.
                </p>

                {pinMsg && (
                  <div
                    className={`p-2.5 rounded text-xs border ${
                      pinMsg.type === "success"
                        ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                        : "bg-red-50 text-red-800 border-red-200"
                    }`}
                  >
                    {pinMsg.text}
                  </div>
                )}

                {hasPinSet && (
                  <div className="bg-slate-50 border border-line rounded p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <p className="font-semibold text-ink">PIN authorization status</p>
                        <p className="text-[11px] text-ink-muted">
                          {pinAllowed
                            ? "Authorized to check in with 6-digit PIN."
                            : "PIN is stored, but PIN check-in is disabled."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={togglePinAllowed}
                        disabled={savingPin}
                        className={pinAllowed ? "btn-secondary text-xs py-1.5" : "btn-primary text-xs py-1.5"}
                      >
                        {pinAllowed ? "Disable PIN check-in" : "Enable PIN check-in"}
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2 bg-slate-50 border border-line rounded p-3">
                  <label className="field-label">
                    {hasPinSet ? "Update 6-digit PIN" : "Set 6-digit PIN for employee"}
                  </label>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative w-full sm:w-36">
                      <input
                        type={showPin ? "text" : "password"}
                        maxLength={6}
                        inputMode="numeric"
                        placeholder="e.g. 123456"
                        className="input text-xs tracking-widest font-mono w-full pr-8 h-10"
                        value={pinDraft}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                          setPinDraft(val);
                        }}
                      />
                      {pinDraft && (
                        <button
                          type="button"
                          onClick={() => setShowPin((v) => !v)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink text-[11px] font-medium px-1.5 py-0.5"
                          title={showPin ? "Hide PIN" : "Show PIN"}
                        >
                          {showPin ? "Hide" : "Show"}
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={generateRandomPin}
                      className="btn-secondary text-xs !py-2 sm:!py-1.5"
                    >
                      Generate random PIN
                    </button>

                    <button
                      type="button"
                      onClick={savePin}
                      disabled={savingPin || pinDraft.length !== 6}
                      className="btn-primary text-xs !py-2 sm:!py-1.5"
                    >
                      {savingPin ? "Saving..." : hasPinSet ? "Update PIN" : "Save & Enable PIN"}
                    </button>

                    {hasPinSet && (
                      <button
                        type="button"
                        onClick={clearPin}
                        disabled={savingPin}
                        className="text-xs text-red-600 hover:text-red-800 hover:underline px-2 py-1.5 w-full sm:w-auto text-left sm:text-right sm:ml-auto"
                      >
                        Remove PIN
                      </button>
                    )}
                  </div>
                  {pinDraft.length > 0 && pinDraft.length < 6 && (
                    <p className="text-[11px] text-amber-700">Enter {6 - pinDraft.length} more digits.</p>
                  )}
                  {showPin && pinDraft.length === 6 && (
                    <p className="text-[11px] text-indigo-700 font-medium">
                      Generated PIN: <span className="font-mono font-bold tracking-wider">{pinDraft}</span> — Share this PIN with {employee.name}.
                    </p>
                  )}
                </div>
              </div>

              {/* Status and Danger Zone */}
              <div className="pt-4 border-t border-gray-200 space-y-3">
                <h3 className="text-sm font-semibold text-gray-900">Account Status</h3>
                <div className="flex items-center gap-3">
                  <button onClick={toggleActive} className="btn-secondary text-xs">
                    {employee.active ? "Deactivate Employee" : "Reactivate Employee"}
                  </button>
                  <button
                    onClick={deleteEmployee}
                    disabled={deleting}
                    className="text-xs rounded-lg px-4 py-2 font-medium bg-red-50 text-red-600 hover:bg-red-100 transition"
                  >
                    {deleting ? "Deleting..." : "Delete Employee Permanently"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
