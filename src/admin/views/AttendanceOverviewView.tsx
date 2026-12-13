"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AttendanceSubNav } from "@/admin/components/attendance/AttendanceSubNav";

interface OverviewData {
  attendanceEnabled: boolean;
  avgAttendancePct: number;
  todaySessions: Array<{
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    attendanceStatus: string;
    course: { id: string; title: string } | null;
    centre: { id: string; name: string } | null;
    _count: { records: number };
  }>;
  lowAttendanceStudents: Array<{
    userId: string;
    userName: string | null;
    email: string;
    courseTitle: string;
    pct: number;
    threshold: number;
    attended: number;
    total: number;
  }>;
}

export function AttendanceOverviewView() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/attendance/overview")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setData(json.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ padding: "1.5rem", maxWidth: "1280px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem" }}>
        <div>
          <span style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: 600, textTransform: "uppercase" }}>
            Classroom Operations
          </span>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#0f172a", margin: "0.2rem 0 0" }}>
            Centre Attendance Dashboard
          </h1>
        </div>
        <Link
          href="/admin/attendance/sessions"
          style={{
            backgroundColor: "#2563eb",
            color: "#ffffff",
            padding: "0.6rem 1.1rem",
            borderRadius: "0.5rem",
            textDecoration: "none",
            fontWeight: 600,
            fontSize: "0.9rem",
          }}
        >
          + Manage &amp; Start Sessions
        </Link>
      </div>

      <AttendanceSubNav />

      {error && (
        <div style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "0.875rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      {loading || !data ? (
        <div style={{ padding: "2rem", color: "#64748b" }}>Loading attendance overview...</div>
      ) : (
        <>
          {!data.attendanceEnabled && (
            <div style={{ backgroundColor: "#fff7ed", border: "1px solid #fdba74", color: "#9a3412", padding: "0.875rem 1rem", borderRadius: "0.5rem", marginBottom: "1.25rem", fontSize: "0.9rem" }}>
              <strong>Pilot Mode (Student UI Hidden):</strong> Attendance is currently disabled in student navigation (`ATTENDANCE_ENABLED=false`). You can still create &amp; test sessions here, or enable it in{" "}
              <Link href="/admin/attendance/settings" style={{ color: "#c2410c", fontWeight: 700 }}>
                Settings
              </Link>
              .
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
            <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.25rem" }}>
              <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>Today&apos;s Sessions</div>
              <div style={{ fontSize: "2rem", fontWeight: 700, color: "#0f172a", marginTop: "0.25rem" }}>{data.todaySessions.length}</div>
            </div>
            <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.25rem" }}>
              <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>Overall Avg Attendance</div>
              <div style={{ fontSize: "2rem", fontWeight: 700, color: "#2563eb", marginTop: "0.25rem" }}>{data.avgAttendancePct}%</div>
            </div>
            <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.25rem" }}>
              <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>Low-Attendance Alerts</div>
              <div style={{ fontSize: "2rem", fontWeight: 700, color: "#ea580c", marginTop: "0.25rem" }}>{data.lowAttendanceStudents.length}</div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "1.5rem" }}>
            <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.25rem" }}>
              <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#0f172a", margin: "0 0 1rem" }}>Today&apos;s Class Sessions</h2>
              {data.todaySessions.length === 0 ? (
                <p style={{ color: "#64748b", fontSize: "0.9rem" }}>No sessions scheduled for today.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {data.todaySessions.map((s) => (
                    <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", border: "1px solid #e2e8f0", borderRadius: "0.5rem" }}>
                      <div>
                        <div style={{ fontWeight: 600, color: "#0f172a" }}>{s.title}</div>
                        <div style={{ fontSize: "0.82rem", color: "#64748b" }}>
                          {s.course?.title} • {new Date(s.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – {new Date(s.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </div>
                      <Link
                        href={`/admin/attendance/sessions/${s.id}`}
                        style={{ backgroundColor: "#f1f5f9", color: "#0f172a", padding: "0.4rem 0.75rem", borderRadius: "0.4rem", textDecoration: "none", fontSize: "0.82rem", fontWeight: 600 }}
                      >
                        {s.attendanceStatus} →
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.25rem" }}>
              <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#0f172a", margin: "0 0 1rem" }}>Low Attendance Students</h2>
              {data.lowAttendanceStudents.length === 0 ? (
                <p style={{ color: "#64748b", fontSize: "0.9rem" }}>No students below threshold.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                  {data.lowAttendanceStudents.map((stu) => (
                    <div key={`${stu.userId}:${stu.courseTitle}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.65rem 0.75rem", border: "1px solid #fee2e2", backgroundColor: "#fef2f2", borderRadius: "0.5rem" }}>
                      <div>
                        <div style={{ fontWeight: 600, color: "#0f172a", fontSize: "0.9rem" }}>{stu.userName || stu.email}</div>
                        <div style={{ fontSize: "0.78rem", color: "#64748b" }}>{stu.courseTitle} ({stu.attended}/{stu.total})</div>
                      </div>
                      <span style={{ fontWeight: 700, color: "#b91c1c", fontSize: "0.9rem" }}>{stu.pct}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
