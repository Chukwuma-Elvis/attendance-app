"use client";

import { useEffect, useState } from "react";

type Change = {
  id: string;
  kind: "ATTENDANCE" | "INFRACTION" | "PENALTY_RULE" | "BIOMETRIC_RESET";
  summary: string;
  requestedBy: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
};

function StatusBadge({ status }: { status: Change["status"] }) {
  const styles =
    status === "PENDING"
      ? "bg-amber-50 text-amber-800 border border-amber-200"
      : status === "APPROVED"
      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
      : "bg-red-50 text-red-800 border border-red-200";
  const label = status.charAt(0) + status.slice(1).toLowerCase();
  return <span className={`inline-block text-xs font-medium rounded px-2 py-0.5 ${styles}`}>{label}</span>;
}

export default function ApprovalsPage() {
  const [role, setRole] = useState<"OWNER" | "ASSISTANT" | null>(null);
  const [changes, setChanges] = useState<Change[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/approvals");
    const data = await res.json();
    setRole(data.role);
    setChanges(data.changes);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function act(id: string, action: "approve" | "reject" | "cancel") {
    if (action === "cancel") {
      const confirmed = window.confirm("Cancel this pending request?");
      if (!confirmed) return;
    }
    setActingId(id);
    if (action === "cancel") {
      await fetch(`/api/approvals/${id}`, { method: "DELETE" });
    } else {
      await fetch(`/api/approvals/${id}/${action}`, { method: "POST" });
    }
    setActingId(null);
    load();
  }

  const pending = changes.filter((c) => c.status === "PENDING");
  const resolved = changes.filter((c) => c.status !== "PENDING");

  return (
    <div className="space-y-6">
      <header className="pb-4 border-b border-line">
        <h1 className="page-title">Approvals</h1>
        <p className="page-subtitle">
          {role === "OWNER"
            ? "Assistant-submitted deduction changes and employee biometric reset requests awaiting review."
            : "Submitted changes that affect deductions wait here for manager approval."}
        </p>
      </header>

      {loading && <div className="panel text-center text-ink-muted py-6 text-sm">Loading...</div>}

      <section className="panel !p-0 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-line flex items-center justify-between">
          <h2 className="section-title">Pending review</h2>
          <span className="text-xs font-mono num text-ink-muted">{pending.length} open</span>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Summary</th>
                <th>Requested by</th>
                <th>Submitted</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {!loading && pending.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-ink-muted py-6">
                    No pending requests.
                  </td>
                </tr>
              )}
              {pending.map((c) => (
                <tr key={c.id}>
                  <td className="font-medium text-ink">{c.summary}</td>
                  <td className="text-ink-muted">{c.requestedBy}</td>
                  <td className="font-mono num text-xs text-ink-muted whitespace-nowrap">
                    {new Date(c.createdAt).toLocaleString()}
                  </td>
                  <td>
                    <div className="flex gap-2">
                      {role === "OWNER" ? (
                        <>
                          <button
                            className="btn-primary text-xs py-1 px-2.5"
                            disabled={actingId === c.id}
                            onClick={() => act(c.id, "approve")}
                          >
                            Approve
                          </button>
                          <button
                            className="btn-secondary text-xs py-1 px-2.5"
                            disabled={actingId === c.id}
                            onClick={() => act(c.id, "reject")}
                          >
                            Reject
                          </button>
                        </>
                      ) : (
                        <button
                          className="btn-secondary text-xs py-1 px-2.5"
                          disabled={actingId === c.id}
                          onClick={() => act(c.id, "cancel")}
                        >
                          Cancel request
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel !p-0 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-line">
          <h2 className="section-title">History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Summary</th>
                <th>Requested by</th>
                <th>Status</th>
                <th>Resolved by</th>
              </tr>
            </thead>
            <tbody>
              {!loading && resolved.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-ink-muted py-6">
                    No resolved requests yet.
                  </td>
                </tr>
              )}
              {resolved.map((c) => (
                <tr key={c.id}>
                  <td className="text-ink">{c.summary}</td>
                  <td className="text-ink-muted">{c.requestedBy}</td>
                  <td>
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="text-ink-muted">{c.resolvedBy ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
