"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { IconDownload } from "@/components/ui/Icons";

type Breakdown = {
  employeeId: string;
  name: string;
  role: string;
  present: number;
  late: number;
  absent: number;
  excused: number;
  offDay: number;
  minorInfractions: number;
  majorInfractions: number;
  miscDeductions: number;
  cashFromAttendance: number;
  cashFromInfractions: number;
  totalDeduction: number;
};

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(n);
}

export default function DeductionsPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<Breakdown[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const qs = new URLSearchParams();
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    const res = await fetch(`/api/deductions?${qs.toString()}`);
    setRows(await res.json());
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const grandTotal = rows.reduce((s, r) => s + r.totalDeduction, 0);

  const canExport = Boolean(from && to);
  const exportHref = `/api/export/attendance?from=${from}&to=${to}`;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
        <div>
          <h1 className="page-title">Deductions</h1>
          <p className="page-subtitle">Attendance and infraction deduction totals by employee.</p>
        </div>
        <Link href="/admin/infractions" className="btn-secondary text-xs">
          Record an infraction
        </Link>
      </header>

      <div className="panel flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="ded-from" className="field-label">
            From
          </label>
          <input
            id="ded-from"
            type="date"
            className="input font-mono num"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="ded-to" className="field-label">
            To
          </label>
          <input
            id="ded-to"
            type="date"
            className="input font-mono num"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
        <button className="btn-secondary" onClick={load}>
          Apply filter
        </button>
        <a
          href={canExport ? exportHref : undefined}
          aria-disabled={!canExport}
          title={canExport ? undefined : "Select both a From and To date to export"}
          className={`btn-primary ${!canExport ? "pointer-events-none opacity-50" : ""}`}
        >
          <IconDownload size={14} />
          <span>Export Excel</span>
        </a>
        <div className="w-full sm:w-auto sm:ml-auto text-left sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0 border-line">
          <p className="text-xs font-medium text-ink-muted">Grand total</p>
          <p className="text-xl font-semibold font-mono num text-brand">{formatCurrency(grandTotal)}</p>
        </div>
      </div>

      <div className="panel !p-0 overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th className="text-right">Present</th>
              <th className="text-right">Late</th>
              <th className="text-right">Absent</th>
              <th className="text-right">Excused</th>
              <th className="text-right">Off day</th>
              <th className="text-right">Minor infr.</th>
              <th className="text-right">Major infr.</th>
              <th className="text-right">Total deduction</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={10} className="text-center text-ink-muted py-6">
                  Loading...
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.employeeId}>
                <td className="font-medium text-ink">{r.name}</td>
                <td className="text-ink-muted">{r.role}</td>
                <td className="text-right font-mono num">{r.present}</td>
                <td className="text-right font-mono num">{r.late}</td>
                <td className="text-right font-mono num">{r.absent}</td>
                <td className="text-right font-mono num">{r.excused}</td>
                <td className="text-right font-mono num text-ink-muted">{r.offDay}</td>
                <td className="text-right font-mono num">{r.minorInfractions}</td>
                <td className="text-right font-mono num">{r.majorInfractions}</td>
                <td className="text-right font-mono num font-semibold text-ink">
                  {formatCurrency(r.totalDeduction)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
