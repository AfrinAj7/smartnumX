"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { AttendanceSubNav } from "@/admin/components/attendance/AttendanceSubNav";

interface SessionItem {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  venue: string | null;
  attendanceStatus: "SCHEDULED" | "OPEN" | "CLOSED" | "CANCELLED";
  qrRefreshSec: number;
  qrGraceSec: number;
  lateAfterMin: number | null;
  course: { id: string; title: string } | null;
  centre: { id: string; name: string } | null;
  _count: { records: number };
}

function getLocalDateStr(d = new Date()) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getLocalTimeStr(d: Date) {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function AttendanceSessionsView() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [courses, setCourses] = useState<Array<{ id: string; title: string; centreId: string | null }>>([]);
  const [centres, setCentres] = useState<Array<{ id: string; name: string }>>([]);
  const [meta, setMeta] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [courseFilter, setCourseFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState(() => {
    const now = new Date();
    const end = new Date(now.getTime() + 60 * 60 * 1000);
    return {
      courseId: "",
      centreId: "",
      title: "",
      date: getLocalDateStr(now),
      startTime: getLocalTimeStr(now),
      endTime: getLocalTimeStr(end),
      venue: "",
      qrRefreshSec: "30",
      lateAfterMin: "",
    };
  });

  const loadSessions = useCallback(async (page = meta.page, pageSize = meta.pageSize) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        status: statusFilter,
      });
      if (courseFilter) qs.set("courseId", courseFilter);

      const res = await fetch(`/api/admin/attendance/sessions?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load sessions.");

      setSessions(json.data.sessions || []);
      setCourses(json.data.courses || []);
      setCentres(json.data.centres || []);
      setMeta(json.data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sessions.");
    } finally {
      setLoading(false);
    }
  }, [meta.page, meta.pageSize, statusFilter, courseFilter]);

  useEffect(() => {
    loadSessions(1, meta.pageSize);
  }, [statusFilter, courseFilter, meta.pageSize]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const startsAt = new Date(`${form.date}T${form.startTime}:00`).toISOString();
        const endsAt = new Date(`${form.date}T${form.endTime}:00`).toISOString();

        const res = await fetch("/api/admin/attendance/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            courseId: form.courseId,
            centreId: form.centreId || null,
            title: form.title,
            startsAt,
            endsAt,
            venue: form.venue || null,
            qrRefreshSec: parseInt(form.qrRefreshSec, 10) || 30,
            lateAfterMin: form.lateAfterMin ? parseInt(form.lateAfterMin, 10) : null,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to create session.");
        setShowCreate(false);
        loadSessions(1, meta.pageSize);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create session.");
      }
    });
  }

  function handleAction(sessionId: string, action: "open" | "close" | "cancel") {
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/attendance/sessions/${sessionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || `Failed to ${action} session.`);
        loadSessions(meta.page, meta.pageSize);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Action failed.");
      }
    });
  }

  return (
    <div style={{ padding: "1.5rem", maxWidth: "1280px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
            Attendance Sessions
          </h1>
          <p style={{ color: "#475569", margin: "0.25rem 0 0", fontSize: "0.9rem" }}>
            Create classroom sessions, open QR attendance, and finalize absentees on close.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setForm((prev) => ({
              ...prev,
              courseId: prev.courseId || courses[0]?.id || "",
              centreId: prev.centreId || centres[0]?.id || "",
            }));
            setShowCreate(true);
          }}
          style={{
            backgroundColor: "#2563eb",
            color: "#ffffff",
            border: "none",
            padding: "0.625rem 1.15rem",
            borderRadius: "0.5rem",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          + New Class Session
        </button>
      </div>

      <AttendanceSubNav />

      {error && (
        <div style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "0.875rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      {/* Filters */}
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginBottom: "1rem", alignItems: "center" }}>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          style={{ padding: "0.5rem 0.75rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }}
        >
          <option value="">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: "0.5rem 0.75rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }}
        >
          <option value="ALL">All Statuses</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="OPEN">Open</option>
          <option value="CLOSED">Closed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>

        <select
          value={meta.pageSize}
          onChange={(e) => setMeta((m) => ({ ...m, pageSize: Number(e.target.value), page: 1 }))}
          style={{ padding: "0.5rem 0.75rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1", marginLeft: "auto" }}
        >
          {[10, 20, 50, 100].map((n) => (
            <option key={n} value={n}>{n} / page</option>
          ))}
        </select>
      </div>

      <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem", textAlign: "left" }}>
          <thead style={{ backgroundColor: "#f8fafc" }}>
            <tr>
              <th style={{ padding: "0.75rem 1rem" }}>Session</th>
              <th style={{ padding: "0.75rem 1rem" }}>Course / Centre</th>
              <th style={{ padding: "0.75rem 1rem" }}>Time</th>
              <th style={{ padding: "0.75rem 1rem" }}>Status</th>
              <th style={{ padding: "0.75rem 1rem" }}>Marked</th>
              <th style={{ padding: "0.75rem 1rem" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ padding: "2rem", textAlign: "center", color: "#64748b" }}>Loading sessions...</td></tr>
            ) : sessions.length === 0 ? (
              <tr><td colSpan={6} style={{ padding: "2rem", textAlign: "center", color: "#64748b" }}>No sessions found.</td></tr>
            ) : (
              sessions.map((s) => (
                <tr key={s.id} style={{ borderTop: "1px solid #e2e8f0" }}>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    <Link href={`/admin/attendance/sessions/${s.id}`} style={{ fontWeight: 600, color: "#0f172a", textDecoration: "none" }}>
                      {s.title}
                    </Link>
                    <div style={{ fontSize: "0.78rem", color: "#64748b" }}>QR {s.qrRefreshSec}s • Grace {s.qrGraceSec}s</div>
                  </td>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    <div style={{ fontWeight: 500 }}>{s.course?.title || "—"}</div>
                    <div style={{ fontSize: "0.78rem", color: "#64748b" }}>{s.centre?.name || s.venue || "Indirapuram"}</div>
                  </td>
                  <td style={{ padding: "0.75rem 1rem", color: "#475569" }}>
                    <div>{new Date(s.startsAt).toLocaleDateString()}</div>
                    <div style={{ fontSize: "0.78rem" }}>
                      {new Date(s.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – {new Date(s.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </td>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    <span style={{
                      padding: "0.2rem 0.6rem",
                      borderRadius: "999px",
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      backgroundColor: s.attendanceStatus === "OPEN" ? "#dcfce7" : s.attendanceStatus === "CLOSED" ? "#f1f5f9" : s.attendanceStatus === "CANCELLED" ? "#fee2e2" : "#dbeafe",
                      color: s.attendanceStatus === "OPEN" ? "#166534" : s.attendanceStatus === "CLOSED" ? "#475569" : s.attendanceStatus === "CANCELLED" ? "#b91c1c" : "#1d4ed8",
                    }}>
                      {s.attendanceStatus}
                    </span>
                  </td>
                  <td style={{ padding: "0.75rem 1rem", fontWeight: 600 }}>{s._count.records}</td>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                      <Link
                        href={`/admin/attendance/sessions/${s.id}`}
                        style={{ backgroundColor: "#f1f5f9", color: "#0f172a", padding: "0.3rem 0.6rem", borderRadius: "0.35rem", textDecoration: "none", fontSize: "0.8rem", fontWeight: 600 }}
                      >
                        Live View
                      </Link>
                      {s.attendanceStatus === "SCHEDULED" && (
                        <button type="button" disabled={isPending} onClick={() => handleAction(s.id, "open")} style={{ backgroundColor: "#16a34a", color: "#fff", border: "none", padding: "0.3rem 0.6rem", borderRadius: "0.35rem", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}>
                          Start
                        </button>
                      )}
                      {s.attendanceStatus === "OPEN" && (
                        <button type="button" disabled={isPending} onClick={() => handleAction(s.id, "close")} style={{ backgroundColor: "#ea580c", color: "#fff", border: "none", padding: "0.3rem 0.6rem", borderRadius: "0.35rem", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}>
                          Close
                        </button>
                      )}
                      {(s.attendanceStatus === "SCHEDULED" || s.attendanceStatus === "OPEN") && (
                        <button type="button" disabled={isPending} onClick={() => handleAction(s.id, "cancel")} style={{ backgroundColor: "#fef2f2", color: "#b91c1c", border: "1px solid #fecaca", padding: "0.3rem 0.6rem", borderRadius: "0.35rem", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}>
                          Cancel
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

      {/* Pagination */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1rem", fontSize: "0.875rem", color: "#64748b" }}>
        <span>Total: {meta.total} sessions</span>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <button type="button" disabled={meta.page <= 1} onClick={() => loadSessions(meta.page - 1, meta.pageSize)} style={{ padding: "0.35rem 0.75rem", borderRadius: "0.35rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", cursor: "pointer" }}>
            Prev
          </button>
          <span>Page {meta.page} of {meta.totalPages}</span>
          <button type="button" disabled={meta.page >= meta.totalPages} onClick={() => loadSessions(meta.page + 1, meta.pageSize)} style={{ padding: "0.35rem 0.75rem", borderRadius: "0.35rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", cursor: "pointer" }}>
            Next
          </button>
        </div>
      </div>

      {/* Create Session Modal */}
      {showCreate && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(15,23,42,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem", zIndex: 50 }}>
          <form onSubmit={handleCreate} style={{ backgroundColor: "#fff", borderRadius: "0.75rem", padding: "1.5rem", width: "100%", maxWidth: "480px", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700, color: "#0f172a" }}>Create Attendance Session</h2>
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.25rem" }}>Tuition Course *</label>
              <select required value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }}>
                <option value="">Select course...</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.25rem" }}>Session Title *</label>
              <input required placeholder="e.g. Quadratic Equations — Lecture 4" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600 }}>Date</label>
                <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} style={{ width: "100%", padding: "0.45rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600 }}>Start</label>
                <input type="time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} style={{ width: "100%", padding: "0.45rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600 }}>End</label>
                <input type="time" required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} style={{ width: "100%", padding: "0.45rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600 }}>QR Refresh (10-120s)</label>
                <input type="number" min={10} max={120} value={form.qrRefreshSec} onChange={(e) => setForm({ ...form, qrRefreshSec: e.target.value })} style={{ width: "100%", padding: "0.45rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600 }}>Late After (min, optional)</label>
                <input type="number" min={0} placeholder="Off" value={form.lateAfterMin} onChange={(e) => setForm({ ...form, lateAfterMin: e.target.value })} style={{ width: "100%", padding: "0.45rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "0.5rem" }}>
              <button type="button" onClick={() => setShowCreate(false)} style={{ padding: "0.5rem 1rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", cursor: "pointer" }}>Cancel</button>
              <button type="submit" disabled={isPending} style={{ padding: "0.5rem 1rem", borderRadius: "0.4rem", border: "none", backgroundColor: "#2563eb", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
                {isPending ? "Creating..." : "Create Session"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
