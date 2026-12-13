"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";

interface LeaveItem {
  id: string;
  courseId: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  decisionNote: string | null;
  createdAt: string;
  course: { id: string; title: string };
}

export function StudentLeaveView() {
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [courses, setCourses] = useState<Array<{ id: string; title: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState({
    courseId: "",
    fromDate: new Date().toISOString().slice(0, 10),
    toDate: new Date().toISOString().slice(0, 10),
    reason: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/student/attendance/leave");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load leaves.");
      setLeaves(json.data.leaves || []);
      setCourses(json.data.courses || []);
      if (json.data.courses?.length > 0 && !form.courseId) {
        setForm((p) => ({ ...p, courseId: json.data.courses[0].id }));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load leaves.");
    } finally {
      setLoading(false);
    }
  }, [form.courseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      try {
        const res = await fetch("/api/student/attendance/leave", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to submit leave.");
        setSuccess("Leave request submitted.");
        setForm((p) => ({ ...p, reason: "" }));
        loadData();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to submit leave.");
      }
    });
  }

  function handleCancel(id: string) {
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/student/attendance/leave/${id}`, { method: "DELETE" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to cancel.");
        loadData();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to cancel.");
      }
    });
  }

  return (
    <div style={{ padding: "1.5rem", maxWidth: "1000px", margin: "0 auto" }}>
      <Link href="/dashboard/attendance" style={{ color: "#2563eb", textDecoration: "none", fontSize: "0.875rem", fontWeight: 600 }}>
        ← Back to My Attendance
      </Link>
      <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#0f172a", margin: "0.5rem 0 1.25rem" }}>
        Leave Requests
      </h1>

      {error && <div style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "0.75rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem" }}>{error}</div>}
      {success && <div style={{ backgroundColor: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", padding: "0.75rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem" }}>{success}</div>}

      <form onSubmit={handleSubmit} style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.25rem", marginBottom: "1.5rem", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
        <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700 }}>Submit New Leave Request</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem" }}>
          <div>
            <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "0.25rem" }}>Course *</label>
            <select required value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }}>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "0.25rem" }}>From Date *</label>
            <input type="date" required value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "0.25rem" }}>To Date *</label>
            <input type="date" required value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
          </div>
        </div>
        <div>
          <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, marginBottom: "0.25rem" }}>Reason *</label>
          <textarea required minLength={5} rows={3} placeholder="Explain why you will be absent (no document upload required)..." value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button type="submit" disabled={isPending} style={{ backgroundColor: "#2563eb", color: "#fff", border: "none", padding: "0.55rem 1.2rem", borderRadius: "0.45rem", fontWeight: 600, cursor: "pointer" }}>
            {isPending ? "Submitting..." : "Submit Leave Request"}
          </button>
        </div>
      </form>

      <div style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem", textAlign: "left" }}>
          <thead style={{ backgroundColor: "#f8fafc" }}>
            <tr>
              <th style={{ padding: "0.75rem 1rem" }}>Course</th>
              <th style={{ padding: "0.75rem 1rem" }}>Dates</th>
              <th style={{ padding: "0.75rem 1rem" }}>Reason</th>
              <th style={{ padding: "0.75rem 1rem" }}>Status</th>
              <th style={{ padding: "0.75rem 1rem" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} style={{ padding: "1.5rem", textAlign: "center", color: "#64748b" }}>Loading...</td></tr>
            ) : leaves.length === 0 ? (
              <tr><td colSpan={5} style={{ padding: "1.5rem", textAlign: "center", color: "#64748b" }}>No leave requests yet.</td></tr>
            ) : (
              leaves.map((l) => (
                <tr key={l.id} style={{ borderTop: "1px solid #e2e8f0" }}>
                  <td style={{ padding: "0.75rem 1rem", fontWeight: 600 }}>{l.course.title}</td>
                  <td style={{ padding: "0.75rem 1rem" }}>{l.fromDate.slice(0, 10)} → {l.toDate.slice(0, 10)}</td>
                  <td style={{ padding: "0.75rem 1rem", color: "#475569" }}>
                    <div>{l.reason}</div>
                    {l.decisionNote && <div style={{ fontSize: "0.78rem", color: "#64748b", marginTop: "0.2rem" }}>Note: {l.decisionNote}</div>}
                  </td>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    <span style={{
                      padding: "0.2rem 0.6rem",
                      borderRadius: "999px",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      backgroundColor: l.status === "APPROVED" ? "#dcfce7" : l.status === "REJECTED" ? "#fee2e2" : l.status === "PENDING" ? "#fef3c7" : "#f1f5f9",
                      color: l.status === "APPROVED" ? "#166534" : l.status === "REJECTED" ? "#b91c1c" : l.status === "PENDING" ? "#92400e" : "#64748b",
                    }}>
                      {l.status}
                    </span>
                  </td>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    {l.status === "PENDING" ? (
                      <button type="button" disabled={isPending} onClick={() => handleCancel(l.id)} style={{ backgroundColor: "#fff", border: "1px solid #cbd5e1", padding: "0.3rem 0.65rem", borderRadius: "0.35rem", fontSize: "0.8rem", cursor: "pointer" }}>
                        Cancel
                      </button>
                    ) : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
