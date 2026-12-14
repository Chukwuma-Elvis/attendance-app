"use client";

import { useEffect, useState, useMemo } from "react";
import { IconAlertTriangle, IconClock, IconMapPin, IconMoon, IconReceipt, IconTrash } from "@/components/ui/Icons";
import { isOvernightDepartment } from "@/lib/geo";

type Rule = { id: string; key: string; label: string; amount: number };

type DepartmentSettings = {
  id: string;
  name: string;
  venueName: string | null;
  venueLatitude: number | null;
  venueLongitude: number | null;
  venueRadiusMeters: number;
  checkInStartTime: string;
  checkInCutoffTime: string;
  checkInEndTime: string;
  checkOutStartTime: string;
  checkOutEndTime: string;
};

export default function SettingsPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [initialRules, setInitialRules] = useState<Rule[]>([]);
  const [deptSettings, setDeptSettings] = useState<DepartmentSettings | null>(null);
  const [initialDeptSettings, setInitialDeptSettings] = useState<DepartmentSettings | null>(null);
  const [loading, setLoading] = useState(true);

  // Penalty rule state
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [ruleMessage, setRuleMessage] = useState<string | null>(null);

  // Venue & Shift state
  const [savingDept, setSavingDept] = useState(false);
  const [deptMessage, setDeptMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);

  // Owner-only clean-slate purge state
  const [sessionRole, setSessionRole] = useState<"OWNER" | "ASSISTANT" | null>(null);
  const [purgePreview, setPurgePreview] = useState<{
    cutoffDate: string;
    departmentName: string;
    confirmPhrase: string;
    preview: {
      infractions: number;
      lateOrAbsentAttendance: number;
      stalePendingApprovals: number;
      preservedPresentOrExcused: number;
    };
  } | null>(null);
  const [loadingPurgePreview, setLoadingPurgePreview] = useState(false);
  const [purgeConfirmInput, setPurgeConfirmInput] = useState("");
  const [purging, setPurging] = useState(false);
  const [purgeResult, setPurgeResult] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    fetch("/api/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setSessionRole(data?.role ?? null))
      .catch(() => setSessionRole(null));
  }, []);

  async function loadPurgePreview() {
    setLoadingPurgePreview(true);
    setPurgeResult(null);
    try {
      const res = await fetch("/api/admin/purge-deductions");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPurgeResult({ text: data.error || "Failed to load purge preview.", error: true });
        return;
      }
      setPurgePreview(data);
    } finally {
      setLoadingPurgePreview(false);
    }
  }

  async function executePurge(e: React.FormEvent) {
    e.preventDefault();
    if (!purgePreview || purgeConfirmInput.trim() !== purgePreview.confirmPhrase) return;
    setPurging(true);
    setPurgeResult(null);
    try {
      const res = await fetch("/api/admin/purge-deductions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmPhrase: purgeConfirmInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPurgeResult({ text: data.error || "Failed to purge prior deductions.", error: true });
        return;
      }
      setPurgeResult({
        text: `Clean slate applied (cutoff ${data.cutoffDate}): deleted ${data.deleted.infractions} infraction(s), ${data.deleted.lateOrAbsentAttendance} late/absent mark(s), and ${data.deleted.stalePendingApprovals} stale pending approval(s).`,
      });
      setPurgeConfirmInput("");
      await loadPurgePreview();
    } finally {
      setPurging(false);
    }
  }

  const isOvernight = deptSettings
    ? isOvernightDepartment({
        checkInStart: deptSettings.checkInStartTime,
        checkInEnd: deptSettings.checkInEndTime,
        checkOutStart: deptSettings.checkOutStartTime,
        checkOutEnd: deptSettings.checkOutEndTime,
      })
    : false;

  const hasDeptChanges = useMemo(() => {
    if (!deptSettings || !initialDeptSettings) return false;
    return (
      (deptSettings.name ?? "") !== (initialDeptSettings.name ?? "") ||
      (deptSettings.venueName ?? "") !== (initialDeptSettings.venueName ?? "") ||
      (deptSettings.venueLatitude ?? null) !== (initialDeptSettings.venueLatitude ?? null) ||
      (deptSettings.venueLongitude ?? null) !== (initialDeptSettings.venueLongitude ?? null) ||
      Number(deptSettings.venueRadiusMeters) !== Number(initialDeptSettings.venueRadiusMeters) ||
      deptSettings.checkInStartTime !== initialDeptSettings.checkInStartTime ||
      deptSettings.checkInCutoffTime !== initialDeptSettings.checkInCutoffTime ||
      deptSettings.checkInEndTime !== initialDeptSettings.checkInEndTime ||
      deptSettings.checkOutStartTime !== initialDeptSettings.checkOutStartTime ||
      deptSettings.checkOutEndTime !== initialDeptSettings.checkOutEndTime
    );
  }, [deptSettings, initialDeptSettings]);

  async function load() {
    setLoading(true);
    try {
      const [rulesRes, deptRes] = await Promise.all([
        fetch("/api/penalty-rules"),
        fetch("/api/department/settings"),
      ]);

      if (rulesRes.ok) {
        const rulesData: Rule[] = await rulesRes.json();
        setRules(rulesData);
        setInitialRules(rulesData);
      }
      if (deptRes.ok) {
        const deptData: DepartmentSettings = await deptRes.json();
        setDeptSettings(deptData);
        setInitialDeptSettings(deptData);
      }
    } catch (e) {
      console.error("Failed to load settings:", e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function updateLocalRule(key: string, amount: number) {
    setRules((prev) => prev.map((r) => (r.key === key ? { ...r, amount } : r)));
  }

  async function saveRule(rule: Rule) {
    setSavingKey(rule.key);
    setRuleMessage(null);
    const res = await fetch("/api/penalty-rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: rule.key, amount: rule.amount }),
    });
    const data = await res.json().catch(() => ({}));
    setSavingKey(null);
    if (res.ok) {
      setInitialRules((prev) =>
        prev.map((ir) => (ir.key === rule.key ? { ...ir, amount: rule.amount } : ir))
      );
    }
    setRuleMessage(data.pending ? "Sent to the owner for approval." : "Saved penalty rule.");
    setTimeout(() => setRuleMessage(null), 3000);
  }

  function detectCurrentGps() {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }

    setDetectingGps(true);
    setDeptMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDeptSettings((prev) =>
          prev
            ? {
                ...prev,
                venueLatitude: Number(pos.coords.latitude.toFixed(6)),
                venueLongitude: Number(pos.coords.longitude.toFixed(6)),
              }
            : null
        );
        setDetectingGps(false);
        setDeptMessage({
          text: `Detected GPS location: ${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)} (Accuracy: ${Math.round(pos.coords.accuracy)}m). Click "Save Venue & Shift Settings" to apply.`,
        });
      },
      (err) => {
        setDetectingGps(false);
        setDeptMessage({
          error: true,
          text: `GPS detection failed: ${err.message}. Please enter coordinates manually.`,
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function saveDepartmentSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!deptSettings) return;

    setSavingDept(true);
    setDeptMessage(null);

    try {
      const res = await fetch("/api/department/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(deptSettings),
      });

      const data = await res.json();
      if (res.ok) {
        setDeptMessage({ text: "Workplace venue location and shift timings updated successfully." });
        setDeptSettings(data.department);
        setInitialDeptSettings(data.department);
      } else {
        setDeptMessage({ error: true, text: data.error || "Failed to update settings." });
      }
    } catch {
      setDeptMessage({ error: true, text: "Network error while saving settings." });
    } finally {
      setSavingDept(false);
      setTimeout(() => setDeptMessage(null), 4000);
    }
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <header className="pb-4 border-b border-line">
        <h1 className="page-title">Venue &amp; Settings</h1>
        <p className="page-subtitle">
          Configure workplace GPS radius, daily shift windows, and automated penalty deductions for{" "}
          <span className="font-medium text-ink">{deptSettings?.name || "your department"}</span>.
        </p>
      </header>

      {/* SECTION 1: WORKPLACE VENUE & SHIFTS */}
      <div className="panel space-y-6">
        <div className="border-b border-line pb-3">
          <h2 className="section-title flex items-center gap-2">
            <IconMapPin size={16} className="text-brand" />
            <span>Workplace venue and geofencing</span>
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Employees must be within this GPS radius when checking in or out on mobile.
          </p>
        </div>

        {deptMessage && (
          <div
            className={`p-3 rounded text-xs font-medium border ${
              deptMessage.error
                ? "bg-red-50 text-red-800 border-red-200"
                : "bg-emerald-50 text-emerald-900 border-emerald-200"
            }`}
          >
            {deptMessage.text}
          </div>
        )}

        <form onSubmit={saveDepartmentSettings} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Department / Team Name
              </label>
              <input
                className="input w-full font-medium"
                placeholder="e.g. Lulu Entertainment or Zaza"
                required
                value={deptSettings?.name ?? ""}
                onChange={(e) =>
                  setDeptSettings((prev) => (prev ? { ...prev, name: e.target.value } : null))
                }
              />
              <span className="text-[11px] text-gray-500 mt-1 block">
                This name appears on the mobile check-in portal and attendance exports.
              </span>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Venue Name / Description
              </label>
              <input
                className="input w-full"
                placeholder="e.g. Studio A / Main Headquarters"
                value={deptSettings?.venueName ?? ""}
                onChange={(e) =>
                  setDeptSettings((prev) => (prev ? { ...prev, venueName: e.target.value } : null))
                }
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-gray-700">Latitude</label>
                <button
                  type="button"
                  onClick={detectCurrentGps}
                  disabled={detectingGps}
                  className="text-xs text-brand hover:underline font-medium inline-flex items-center gap-1"
                >
                  <IconMapPin size={13} />
                  <span>{detectingGps ? "Detecting GPS..." : "Use current location"}</span>
                </button>
              </div>
              <input
                type="number"
                step="0.000001"
                className="input w-full"
                placeholder="e.g. 6.524379"
                value={deptSettings?.venueLatitude ?? ""}
                onChange={(e) =>
                  setDeptSettings((prev) =>
                    prev
                      ? {
                          ...prev,
                          venueLatitude: e.target.value === "" ? null : Number(e.target.value),
                        }
                      : null
                  )
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Longitude</label>
              <input
                type="number"
                step="0.000001"
                className="input w-full"
                placeholder="e.g. 3.379206"
                value={deptSettings?.venueLongitude ?? ""}
                onChange={(e) =>
                  setDeptSettings((prev) =>
                    prev
                      ? {
                          ...prev,
                          venueLongitude: e.target.value === "" ? null : Number(e.target.value),
                        }
                      : null
                  )
                }
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Allowed Geofence Radius (Meters)
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                <input
                  type="number"
                  min="20"
                  max="5000"
                  className="input w-full sm:w-36"
                  value={deptSettings?.venueRadiusMeters ?? 100}
                  onChange={(e) =>
                    setDeptSettings((prev) =>
                      prev ? { ...prev, venueRadiusMeters: Number(e.target.value) || 100 } : null
                    )
                  }
                />
                <span className="text-xs text-gray-500">
                  Employees must be within this distance from the venue coordinates to check in. Recommended: <strong>100m - 200m</strong>.
                </span>
              </div>
            </div>
          </div>

          {/* SECTION 2: SHIFT TIMINGS */}
          <div className="pt-4 border-t border-line space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="section-title flex items-center gap-1.5">
                  <IconClock size={15} className="text-brand" />
                  <span>Check-in and check-out windows</span>
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Check-ins after the on-time cutoff are marked late and apply the late deduction.
                </p>
              </div>
              {isOvernight && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-slate-100 text-ink border border-line-strong self-start sm:self-auto">
                  <IconMoon size={13} className="text-brand" />
                  <span>Overnight shift</span>
                </span>
              )}
            </div>

            {isOvernight && (
              <div className="bg-slate-50 border border-line rounded p-3 text-xs text-ink flex items-start gap-2.5">
                <IconMoon size={15} className="text-brand mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-semibold">Overnight shift (crosses midnight)</p>
                  <p className="text-[11px] text-ink-muted leading-relaxed">
                    Next-morning check-outs are mapped back to the shift date on which employees arrived.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Check-In Window Opens
                </label>
                <input
                  type="time"
                  className="input w-full"
                  value={deptSettings?.checkInStartTime ?? "07:00"}
                  onChange={(e) =>
                    setDeptSettings((prev) =>
                      prev ? { ...prev, checkInStartTime: e.target.value } : null
                    )
                  }
                />
                <span className="text-[10px] text-gray-400">Earliest allowed arrival</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-800 mb-1">
                  On-Time Cutoff (Lateness Deadline)
                </label>
                <input
                  type="time"
                  className="input w-full border-amber-300 bg-amber-50/30 font-bold"
                  value={deptSettings?.checkInCutoffTime ?? "09:15"}
                  onChange={(e) =>
                    setDeptSettings((prev) =>
                      prev ? { ...prev, checkInCutoffTime: e.target.value } : null
                    )
                  }
                />
                <span className="text-[10px] text-amber-700">Check-in after this = LATE</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Check-In Window Closes
                </label>
                <input
                  type="time"
                  className="input w-full"
                  value={deptSettings?.checkInEndTime ?? "13:00"}
                  onChange={(e) =>
                    setDeptSettings((prev) =>
                      prev ? { ...prev, checkInEndTime: e.target.value } : null
                    )
                  }
                />
                <span className="text-[10px] text-gray-400">No arrival check-in after this</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Check-Out Window Opens
                </label>
                <input
                  type="time"
                  className="input w-full"
                  value={deptSettings?.checkOutStartTime ?? "16:30"}
                  onChange={(e) =>
                    setDeptSettings((prev) =>
                      prev ? { ...prev, checkOutStartTime: e.target.value } : null
                    )
                  }
                />
                <span className="text-[11px] text-ink-muted">
                  {isOvernight ? "Earliest departure (next morning)" : "Earliest allowed departure"}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Check-Out Window Closes
                </label>
                <input
                  type="time"
                  className="input w-full"
                  value={deptSettings?.checkOutEndTime ?? "21:00"}
                  onChange={(e) =>
                    setDeptSettings((prev) =>
                      prev ? { ...prev, checkOutEndTime: e.target.value } : null
                    )
                  }
                />
                <span className="text-[11px] text-ink-muted">
                  {isOvernight ? "Latest departure (next morning)" : "Latest departure check-out"}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button type="submit" className="btn-primary" disabled={savingDept || loading || !hasDeptChanges}>
              {savingDept ? "Saving Settings..." : "Save Venue & Shift Settings"}
            </button>
          </div>
        </form>
      </div>

      {/* SECTION 3: PENALTY DEDUCTIONS */}
      <div className="panel space-y-4">
        <div>
          <h2 className="section-title flex items-center gap-2">
            <IconReceipt size={16} className="text-brand" />
            <span>Penalty rules</span>
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Applied automatically when an employee is marked late, absent, or issued an infraction.
          </p>
        </div>

        {ruleMessage && <p className="text-xs text-emerald-600 font-semibold">{ruleMessage}</p>}

        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Deduction Type</th>
                <th>Cash Penalty (₦)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={3} className="text-center text-gray-400 py-6">
                    Loading settings...
                  </td>
                </tr>
              )}
              {rules.map((r) => {
                const origRule = initialRules.find((ir) => ir.key === r.key);
                const hasRuleChanged = origRule ? origRule.amount !== r.amount : false;

                return (
                  <tr key={r.key}>
                    <td className="font-medium text-gray-900">{r.label}</td>
                    <td>
                      <input
                        type="number"
                        className="input w-36"
                        value={r.amount}
                        onChange={(e) => updateLocalRule(r.key, Number(e.target.value))}
                      />
                    </td>
                    <td>
                      <button
                        className="btn-secondary text-xs"
                        onClick={() => saveRule(r)}
                        disabled={savingKey === r.key || !hasRuleChanged}
                      >
                        {savingKey === r.key ? "Saving..." : "Save Amount"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 4: OWNER-ONLY CLEAN-SLATE DEDUCTIONS PURGE */}
      {sessionRole === "OWNER" && (
        <section className="panel border-red-200 space-y-4">
          <div className="border-b border-red-100 pb-3">
            <h2 className="section-title text-red-900 flex items-center gap-2">
              <IconAlertTriangle size={16} className="text-red-700" />
              <span>Clean-slate deductions purge</span>
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Permanently delete all infraction records, late/absent attendance marks, and stale pending deduction approvals prior to today (UTC) for{" "}
              <span className="font-medium text-ink">{deptSettings?.name || "this department"}</span>. Present and excused attendance records and all records from today onward are preserved.
            </p>
          </div>

          {purgeResult && (
            <div
              role="status"
              className={`rounded border px-3.5 py-2.5 text-xs font-medium ${
                purgeResult.error
                  ? "bg-red-50 text-red-900 border-red-200"
                  : "bg-emerald-50 text-emerald-950 border-emerald-200"
              }`}
            >
              {purgeResult.text}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadPurgePreview}
              disabled={loadingPurgePreview}
              className="btn-secondary text-xs"
            >
              {loadingPurgePreview ? "Calculating counts..." : purgePreview ? "Refresh preview counts" : "Preview records to purge"}
            </button>
            {purgePreview && (
              <span className="text-xs font-mono num text-ink-muted">
                Cutoff: before {purgePreview.cutoffDate} (UTC)
              </span>
            )}
          </div>

          {purgePreview && (
            <form onSubmit={executePurge} className="space-y-4 pt-1">
              <div className="metric-strip grid-cols-2 sm:grid-cols-4">
                <div className="p-3">
                  <p className="text-xs text-ink-muted">Infractions to delete</p>
                  <p className="text-lg font-mono num font-semibold text-red-700 mt-0.5">
                    {purgePreview.preview.infractions}
                  </p>
                </div>
                <div className="p-3">
                  <p className="text-xs text-ink-muted">Late / Absent to delete</p>
                  <p className="text-lg font-mono num font-semibold text-red-700 mt-0.5">
                    {purgePreview.preview.lateOrAbsentAttendance}
                  </p>
                </div>
                <div className="p-3">
                  <p className="text-xs text-ink-muted">Stale pending approvals</p>
                  <p className="text-lg font-mono num font-semibold text-amber-800 mt-0.5">
                    {purgePreview.preview.stalePendingApprovals}
                  </p>
                </div>
                <div className="p-3">
                  <p className="text-xs text-ink-muted">Present / Excused kept</p>
                  <p className="text-lg font-mono num font-semibold text-emerald-800 mt-0.5">
                    {purgePreview.preview.preservedPresentOrExcused}
                  </p>
                </div>
              </div>

              <div className="rounded border border-red-200 bg-red-50/50 p-3.5 space-y-3">
                <div>
                  <label htmlFor="purge-confirm-input" className="field-label text-red-900">
                    Type <code className="font-mono font-semibold">{purgePreview.confirmPhrase}</code> to confirm irreversible deletion
                  </label>
                  <input
                    id="purge-confirm-input"
                    className="input w-full sm:max-w-sm font-mono text-xs"
                    placeholder={purgePreview.confirmPhrase}
                    value={purgeConfirmInput}
                    onChange={(e) => setPurgeConfirmInput(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  disabled={
                    purging ||
                    purgeConfirmInput.trim() !== purgePreview.confirmPhrase ||
                    (purgePreview.preview.infractions === 0 &&
                      purgePreview.preview.lateOrAbsentAttendance === 0 &&
                      purgePreview.preview.stalePendingApprovals === 0)
                  }
                  className="btn-danger text-xs"
                >
                  <IconTrash size={14} />
                  <span>{purging ? "Purging records..." : "Purge prior infractions & deductions"}</span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
