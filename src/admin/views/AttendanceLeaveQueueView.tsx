"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { AttendanceSubNav } from "@/admin/components/attendance/AttendanceSubNav";

interface AdminLeaveItem {
  id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  decisionNote: string | null;
  createdAt: string;
  user: { id: string; name: string | null; email: string; phone: string | null };
  course: { id: string; title: string };
}

export function AttendanceLeaveQueueView() {
  const [items, setItems] = useState<AdminLeaveItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [meta, setMeta] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [decisionModal, setDecisionModal] = useState<{
    item: AdminLeaveItem;
    decision: "APPROVED" | "REJECTED";
    note: string;
  } | null>(null);

  const loadQueue = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(meta.pageSize),
        status: statusFilter,
      });
      const res = await fetch(`/api/admin/attendance/leave?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load leave queue.");
      setItems(json.data.items || []);
      setMeta(json.data.meta);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load queue.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, meta.pageSize]);

  useEffect(() => {
    loadQueue(1);
  }, [loadQueue]);

  function handleDecide(e: React.FormEvent) {
    e.preventDefault();
    if (!decisionModal) return;

    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/attendance/leave/${decisionModal.item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision: decisionModal.decision,
            note: decisionModal.note,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Decision failed.");
        setDecisionModal(null);
        loadQueue(meta.page);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Decision failed.");
      }
    });
  }

  return (
    <div style={{ padding: "1.5rem", maxWidth: "1280px", margin: "0 auto" }}>
      <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#0f172a", margin: "0 0 1rem" }}>
        Leave Requests Queue
      </h1>
      <AttendanceSubNav />

      {error && (
        <div style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "0.75rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem", alignItems: "center" }}>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: "0.5rem 0.75rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }}>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="ALL">All</option>
        </select>
      </div>

      <div style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem", textAlign: "left" }}>
          <thead style={{ backgroundColor: "#f8fafc" }}>
            <tr>
              <th style={{ padding: "0.75rem 1rem" }}>Student</th>
              <th style={{ padding: "0.75rem 1rem" }}>Course</th>
              <th style={{ padding: "0.75rem 1rem" }}>Dates</th>
              <th style={{ padding: "0.75rem 1rem" }}>Reason</th>
              <th style={{ padding: "0.75rem 1rem" }}>Status</th>
              <th style={{ padding: "0.75rem 1rem" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ padding: "2rem", textAlign: "center", color: "#64748b" }}>Loading...</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={6} style={{ padding: "2rem", textAlign: "center", color: "#64748b" }}>No leave requests found.</td></tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} style={{ borderTop: "1px solid #e2e8f0" }}>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    <div style={{ fontWeight: 600 }}>{item.user.name || item.user.email}</div>
                    <div style={{ fontSize: "0.75rem", color: "#64748b" }}>{item.user.email}</div>
                  </td>
                  <td style={{ padding: "0.75rem 1rem" }}>{item.course.title}</td>
                  <td style={{ padding: "0.75rem 1rem" }}>{item.fromDate.slice(0, 10)} → {item.toDate.slice(0, 10)}</td>
                  <td style={{ padding: "0.75rem 1rem", color: "#475569" }}>{item.reason}</td>
                  <td style={{ padding: "0.75rem 1rem", fontWeight: 700 }}>{item.status}</td>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    {item.status === "PENDING" ? (
                      <div style={{ display: "flex", gap: "0.4rem" }}>
                        <button type="button" onClick={() => setDecisionModal({ item, decision: "APPROVED", note: "" })} style={{ backgroundColor: "#16a34a", color: "#fff", border: "none", padding: "0.35rem 0.65rem", borderRadius: "0.35rem", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}>Approve</button>
                        <button type="button" onClick={() => setDecisionModal({ item, decision: "REJECTED", note: "" })} style={{ backgroundColor: "#dc2626", color: "#fff", border: "none", padding: "0.35rem 0.65rem", borderRadius: "0.35rem", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}>Reject</button>
                      </div>
                    ) : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {decisionModal && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(15,23,42,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem", zIndex: 50 }}>
          <form onSubmit={handleDecide} style={{ backgroundColor: "#fff", borderRadius: "0.75rem", padding: "1.5rem", width: "100%", maxWidth: "420px", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700 }}>
              {decisionModal.decision === "APPROVED" ? "Approve Leave" : "Reject Leave"} — {decisionModal.item.user.name || decisionModal.item.user.email}
            </h3>
            <textarea
              rows={3}
              placeholder="Optional decision note..."
              value={decisionModal.note}
              onChange={(e) => setDecisionModal({ ...decisionModal, note: e.target.value })}
              style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button type="button" onClick={() => setDecisionModal(null)} style={{ padding: "0.45rem 0.9rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", cursor: "pointer" }}>Cancel</button>
              <button type="submit" disabled={isPending} style={{ padding: "0.45rem 0.9rem", borderRadius: "0.4rem", border: "none", backgroundColor: decisionModal.decision === "APPROVED" ? "#16a34a" : "#dc2626", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
                Confirm
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
