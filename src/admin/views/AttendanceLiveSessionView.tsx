"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";

interface AuditEntry {
  id: string;
  actorId: string;
  before: unknown;
  after: unknown;
  reason: string | null;
  at: string;
}

interface RosterStudent {
  userId: string;
  enrollmentId: string;
  name: string | null;
  email: string;
  phone: string | null;
  deliveryMode: string | null;
  status: "PRESENT" | "LATE" | "ABSENT" | null;
  method: string | null;
  markedAt: string | null;
  note: string | null;
  history: AuditEntry[];
}

interface LiveSessionPayload {
  session: {
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    attendanceStatus: "SCHEDULED" | "OPEN" | "CLOSED" | "CANCELLED";
    qrRefreshSec: number;
    qrGraceSec: number;
    lateAfterMin: number | null;
    course: { id: string; title: string } | null;
    centre: { id: string; name: string } | null;
  };
  counts: {
    enrolled: number;
    present: number;
    late: number;
    absent: number;
    unmarked: number;
    attendancePct: number;
  };
  roster: RosterStudent[];
  recentScans: Array<{
    id: string;
    userId: string;
    userName: string;
    result: string;
    at: string;
  }>;
}

export function AttendanceLiveSessionView({ sessionId }: { sessionId: string }) {
  const [data, setData] = useState<LiveSessionPayload | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [markModal, setMarkModal] = useState<{
    student: RosterStudent;
    status: "PRESENT" | "LATE" | "ABSENT";
    reason: string;
  } | null>(null);

  const [historyStudent, setHistoryStudent] = useState<RosterStudent | null>(null);

  const fetchLive = useCallback(async () => {
    try {
      const qs = search ? `?search=${encodeURIComponent(search)}` : "";
      const res = await fetch(`/api/admin/attendance/sessions/${sessionId}/live${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load session.");
      setData(json.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load session.");
    } finally {
      setLoading(false);
    }
  }, [sessionId, search]);

  useEffect(() => {
    fetchLive();
    const timer = setInterval(fetchLive, 5000);
    return () => clearInterval(timer);
  }, [fetchLive]);

  function handleSessionAction(action: "open" | "close") {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/attendance/sessions/${sessionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Action failed.");
        fetchLive();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Action failed.");
      }
    });
  }

  function handleManualMarkSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!markModal) return;

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/attendance/records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            userId: markModal.student.userId,
            status: markModal.status,
            reason: markModal.reason,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to update record.");
        setMarkModal(null);
        fetchLive();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update record.");
      }
    });
  }

  if (loading && !data) {
    return <div style={{ padding: "2rem", color: "#64748b" }}>Loading live session...</div>;
  }

  if (!data) {
    return <div style={{ padding: "2rem", color: "#b91c1c" }}>{error || "Session not found."}</div>;
  }

  const { session, counts, roster, recentScans } = data;

  return (
    <div style={{ padding: "1.5rem", maxWidth: "1280px", margin: "0 auto" }}>
      <Link href="/admin/attendance/sessions" style={{ color: "#2563eb", textDecoration: "none", fontSize: "0.875rem", fontWeight: 600 }}>
        ← Back to Sessions
      </Link>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem", margin: "0.75rem 0 1.25rem" }}>
        <div>
          <h1 style={{ fontSize: "1.65rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>{session.title}</h1>
          <p style={{ color: "#64748b", margin: "0.25rem 0 0", fontSize: "0.9rem" }}>
            {session.course?.title} • {session.centre?.name || "Centre"} • {new Date(session.startsAt).toLocaleString()}
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          {session.attendanceStatus === "SCHEDULED" && (
            <button type="button" disabled={isPending} onClick={() => handleSessionAction("open")} style={{ backgroundColor: "#16a34a", color: "#fff", border: "none", padding: "0.55rem 1rem", borderRadius: "0.45rem", fontWeight: 600, cursor: "pointer" }}>
              ▶ Start Attendance
            </button>
          )}
          {session.attendanceStatus === "OPEN" && (
            <>
              <Link
                href={`/admin/attendance/sessions/${sessionId}/display`}
                style={{ backgroundColor: "#2563eb", color: "#fff", padding: "0.55rem 1rem", borderRadius: "0.45rem", textDecoration: "none", fontWeight: 600 }}
              >
                📺 Open QR Display
              </Link>
              <button type="button" disabled={isPending} onClick={() => handleSessionAction("close")} style={{ backgroundColor: "#ea580c", color: "#fff", border: "none", padding: "0.55rem 1rem", borderRadius: "0.45rem", fontWeight: 600, cursor: "pointer" }}>
                ⏹ Close &amp; Finalize
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "0.75rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      {/* Live Counters */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "0.75rem", marginBottom: "1.5rem" }}>
        {[
          { label: "Status", value: session.attendanceStatus, color: "#0f172a" },
          { label: "Enrolled", value: counts.enrolled, color: "#0f172a" },
          { label: "Present", value: counts.present, color: "#166534" },
          { label: "Late", value: counts.late, color: "#92400e" },
          { label: "Absent", value: counts.absent, color: "#b91c1c" },
          { label: "Attendance %", value: `${counts.attendancePct}%`, color: "#2563eb" },
        ].map((c) => (
          <div key={c.label} style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.65rem", padding: "1rem" }}>
            <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>{c.label}</div>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: c.color, marginTop: "0.2rem" }}>{c.value}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "1.25rem", alignItems: "start" }}>
        {/* Roster */}
        <div style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem", gap: "0.75rem", flexWrap: "wrap" }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>Student Roster (Auto-updates every 5s)</h2>
            <input
              type="search"
              placeholder="Search student..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ padding: "0.45rem 0.75rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1", fontSize: "0.875rem" }}
            />
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem", textAlign: "left" }}>
              <thead style={{ backgroundColor: "#f8fafc" }}>
                <tr>
                  <th style={{ padding: "0.6rem" }}>Student</th>
                  <th style={{ padding: "0.6rem" }}>Status</th>
                  <th style={{ padding: "0.6rem" }}>Method / Time</th>
                  <th style={{ padding: "0.6rem" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {roster.length === 0 ? (
                  <tr><td colSpan={4} style={{ padding: "1.5rem", textAlign: "center", color: "#64748b" }}>No eligible students found.</td></tr>
                ) : (
                  roster.map((stu) => (
                    <tr key={stu.userId} style={{ borderTop: "1px solid #e2e8f0" }}>
                      <td style={{ padding: "0.6rem" }}>
                        <div style={{ fontWeight: 600, color: "#0f172a" }}>{stu.name || stu.email}</div>
                        <div style={{ fontSize: "0.75rem", color: "#64748b" }}>{stu.email} • {stu.deliveryMode}</div>
                      </td>
                      <td style={{ padding: "0.6rem" }}>
                        <span style={{
                          padding: "0.18rem 0.55rem",
                          borderRadius: "999px",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          backgroundColor: stu.status === "PRESENT" ? "#dcfce7" : stu.status === "LATE" ? "#fef3c7" : stu.status === "ABSENT" ? "#fee2e2" : "#f1f5f9",
                          color: stu.status === "PRESENT" ? "#166534" : stu.status === "LATE" ? "#92400e" : stu.status === "ABSENT" ? "#b91c1c" : "#64748b",
                        }}>
                          {stu.status || "UNMARKED"}
                        </span>
                      </td>
                      <td style={{ padding: "0.6rem", color: "#475569" }}>
                        {stu.markedAt ? (
                          <>
                            <div>{stu.method}</div>
                            <div style={{ fontSize: "0.75rem" }}>{new Date(stu.markedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
                          </>
                        ) : "—"}
                      </td>
                      <td style={{ padding: "0.6rem" }}>
                        <div style={{ display: "flex", gap: "0.35rem" }}>
                          <button
                            type="button"
                            onClick={() => setMarkModal({ student: stu, status: stu.status || "PRESENT", reason: "" })}
                            style={{ padding: "0.25rem 0.55rem", borderRadius: "0.35rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", fontSize: "0.78rem", fontWeight: 600, cursor: "pointer" }}
                          >
                            Edit
                          </button>
                          {stu.history.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setHistoryStudent(stu)}
                              style={{ padding: "0.25rem 0.55rem", borderRadius: "0.35rem", border: "1px solid #e2e8f0", backgroundColor: "#f8fafc", fontSize: "0.78rem", cursor: "pointer" }}
                            >
                              History ({stu.history.length})
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Scan Attempts */}
        <div style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1rem" }}>
          <h2 style={{ margin: "0 0 0.75rem", fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>Recent Scans</h2>
          {recentScans.length === 0 ? (
            <p style={{ color: "#64748b", fontSize: "0.85rem" }}>No scan attempts yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {recentScans.map((sc) => (
                <div key={sc.id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", padding: "0.45rem 0.6rem", backgroundColor: "#f8fafc", borderRadius: "0.4rem" }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{sc.userName}</div>
                    <div style={{ color: "#64748b" }}>{new Date(sc.at).toLocaleTimeString()}</div>
                  </div>
                  <span style={{ fontWeight: 700, color: sc.result === "OK" ? "#166534" : sc.result === "DUPLICATE" ? "#2563eb" : "#b91c1c" }}>
                    {sc.result}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Manual Mark Modal */}
      {markModal && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(15,23,42,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem", zIndex: 50 }}>
          <form onSubmit={handleManualMarkSubmit} style={{ backgroundColor: "#fff", borderRadius: "0.75rem", padding: "1.5rem", width: "100%", maxWidth: "420px", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700 }}>
              Manual Attendance — {markModal.student.name || markModal.student.email}
            </h3>
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.25rem" }}>Status</label>
              <select
                value={markModal.status}
                onChange={(e) => setMarkModal({ ...markModal, status: e.target.value as "PRESENT" | "LATE" | "ABSENT" })}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }}
              >
                <option value="PRESENT">PRESENT</option>
                <option value="LATE">LATE</option>
                <option value="ABSENT">ABSENT</option>
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.25rem" }}>Reason (Mandatory, audit-logged) *</label>
              <textarea
                required
                minLength={3}
                rows={3}
                placeholder="e.g. Phone battery dead; verified physically in classroom"
                value={markModal.reason}
                onChange={(e) => setMarkModal({ ...markModal, reason: e.target.value })}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button type="button" onClick={() => setMarkModal(null)} style={{ padding: "0.45rem 0.9rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", cursor: "pointer" }}>Cancel</button>
              <button type="submit" disabled={isPending} style={{ padding: "0.45rem 0.9rem", borderRadius: "0.4rem", border: "none", backgroundColor: "#2563eb", color: "#fff", fontWeight: 600, cursor: "pointer" }}>Save</button>
            </div>
          </form>
        </div>
      )}

      {/* Change History Modal */}
      {historyStudent && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(15,23,42,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem", zIndex: 50 }}>
          <div style={{ backgroundColor: "#fff", borderRadius: "0.75rem", padding: "1.5rem", width: "100%", maxWidth: "500px" }}>
            <h3 style={{ margin: "0 0 1rem", fontSize: "1.1rem", fontWeight: 700 }}>
              Change History — {historyStudent.name || historyStudent.email}
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", maxHeight: "320px", overflowY: "auto" }}>
              {historyStudent.history.map((h) => (
                <div key={h.id} style={{ border: "1px solid #e2e8f0", borderRadius: "0.5rem", padding: "0.65rem", fontSize: "0.82rem" }}>
                  <div style={{ fontWeight: 600 }}>{new Date(h.at).toLocaleString()}</div>
                  <div style={{ color: "#475569" }}>Reason: {h.reason || "—"}</div>
                  <div style={{ color: "#64748b", fontSize: "0.75rem" }}>
                    After: {JSON.stringify(h.after)}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1rem" }}>
              <button type="button" onClick={() => setHistoryStudent(null)} style={{ padding: "0.45rem 0.9rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", cursor: "pointer" }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
