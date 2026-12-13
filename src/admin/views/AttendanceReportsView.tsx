"use client";

import { useCallback, useEffect, useState } from "react";
import { AttendanceSubNav } from "@/admin/components/attendance/AttendanceSubNav";

interface ReportRow {
  userId: string;
  userName: string | null;
  email: string;
  courseId: string;
  courseTitle: string;
  present: number;
  late: number;
  absentRaw: number;
  leaveApproved: number;
  absentEffective: number;
  totalFinalized: number;
  rawPct: number;
  effectivePct: number;
}

export function AttendanceReportsView() {
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [courses, setCourses] = useState<Array<{ id: string; title: string }>>([]);
  const [meta, setMeta] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 1 });
  const [courseId, setCourseId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async (page = 1, pageSize = meta.pageSize) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (courseId) qs.set("courseId", courseId);
      if (fromDate) qs.set("fromDate", fromDate);
      if (toDate) qs.set("toDate", toDate);
      if (search) qs.set("search", search);

      const res = await fetch(`/api/admin/attendance/reports?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load reports.");
      setRows(json.data.rows || []);
      setCourses(json.data.courses || []);
      setMeta(json.data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reports.");
    } finally {
      setLoading(false);
    }
  }, [courseId, fromDate, toDate, search, meta.pageSize]);

  useEffect(() => {
    loadReports(1, meta.pageSize);
  }, [courseId, fromDate, toDate, meta.pageSize]); // eslint-disable-line react-hooks/exhaustive-deps

  function getExportUrl(format: "csv" | "xlsx") {
    const qs = new URLSearchParams({ format });
    if (courseId) qs.set("courseId", courseId);
    if (fromDate) qs.set("fromDate", fromDate);
    if (toDate) qs.set("toDate", toDate);
    if (search) qs.set("search", search);
    return `/api/admin/attendance/reports/export?${qs.toString()}`;
  }

  return (
    <div style={{ padding: "1.5rem", maxWidth: "1280px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
            Attendance Reports &amp; Export
          </h1>
          <p style={{ color: "#475569", margin: "0.25rem 0 0", fontSize: "0.9rem" }}>
            Compare raw vs effective attendance (with approved leave excluded) and export up to 5,000 rows.
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.5rem" }}>
          <a href={getExportUrl("csv")} style={{ padding: "0.5rem 0.9rem", borderRadius: "0.45rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", color: "#0f172a", textDecoration: "none", fontSize: "0.85rem", fontWeight: 600 }}>
            ⬇ Export CSV
          </a>
          <a href={getExportUrl("xlsx")} style={{ padding: "0.5rem 0.9rem", borderRadius: "0.45rem", backgroundColor: "#2563eb", color: "#fff", textDecoration: "none", fontSize: "0.85rem", fontWeight: 600 }}>
            ⬇ Export Excel
          </a>
        </div>
      </div>

      <AttendanceSubNav />

      {error && (
        <div style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "0.875rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadReports(1, meta.pageSize);
        }}
        style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap", marginBottom: "1rem", alignItems: "center" }}
      >
        <select value={courseId} onChange={(e) => setCourseId(e.target.value)} style={{ padding: "0.45rem 0.75rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }}>
          <option value="">All Courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={{ padding: "0.45rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} style={{ padding: "0.45rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
        <input type="search" placeholder="Search student..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ padding: "0.45rem 0.75rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
        <button type="submit" style={{ padding: "0.45rem 0.9rem", borderRadius: "0.4rem", border: "none", backgroundColor: "#0f172a", color: "#fff", fontWeight: 600, cursor: "pointer" }}>Filter</button>
        <select value={meta.pageSize} onChange={(e) => setMeta((m) => ({ ...m, pageSize: Number(e.target.value) }))} style={{ padding: "0.45rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1", marginLeft: "auto" }}>
          {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
        </select>
      </form>

      <div style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem", textAlign: "left" }}>
          <thead style={{ backgroundColor: "#f8fafc" }}>
            <tr>
              <th style={{ padding: "0.75rem 1rem" }}>Student</th>
              <th style={{ padding: "0.75rem 1rem" }}>Course</th>
              <th style={{ padding: "0.75rem 1rem" }}>Finalized</th>
              <th style={{ padding: "0.75rem 1rem" }}>Present</th>
              <th style={{ padding: "0.75rem 1rem" }}>Late</th>
              <th style={{ padding: "0.75rem 1rem" }}>Leave Approved</th>
              <th style={{ padding: "0.75rem 1rem" }}>Absent (Eff)</th>
              <th style={{ padding: "0.75rem 1rem" }}>Raw %</th>
              <th style={{ padding: "0.75rem 1rem" }}>Effective %</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} style={{ padding: "2rem", textAlign: "center", color: "#64748b" }}>Loading report...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={9} style={{ padding: "2rem", textAlign: "center", color: "#64748b" }}>No finalized attendance records match these filters.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={`${r.userId}:${r.courseId}`} style={{ borderTop: "1px solid #e2e8f0" }}>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    <div style={{ fontWeight: 600 }}>{r.userName || r.email}</div>
                    <div style={{ fontSize: "0.75rem", color: "#64748b" }}>{r.email}</div>
                  </td>
                  <td style={{ padding: "0.75rem 1rem" }}>{r.courseTitle}</td>
                  <td style={{ padding: "0.75rem 1rem" }}>{r.totalFinalized}</td>
                  <td style={{ padding: "0.75rem 1rem", color: "#166534", fontWeight: 600 }}>{r.present}</td>
                  <td style={{ padding: "0.75rem 1rem", color: "#92400e", fontWeight: 600 }}>{r.late}</td>
                  <td style={{ padding: "0.75rem 1rem", color: "#2563eb", fontWeight: 600 }}>{r.leaveApproved}</td>
                  <td style={{ padding: "0.75rem 1rem", color: "#b91c1c" }}>{r.absentEffective}</td>
                  <td style={{ padding: "0.75rem 1rem" }}>{r.rawPct}%</td>
                  <td style={{ padding: "0.75rem 1rem", fontWeight: 700, color: r.effectivePct < 75 ? "#b91c1c" : "#166534" }}>{r.effectivePct}%</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1rem", fontSize: "0.875rem", color: "#64748b" }}>
        <span>Total: {meta.total} rows</span>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <button type="button" disabled={meta.page <= 1} onClick={() => loadReports(meta.page - 1, meta.pageSize)} style={{ padding: "0.35rem 0.75rem", borderRadius: "0.35rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", cursor: "pointer" }}>Prev</button>
          <span>Page {meta.page} of {meta.totalPages}</span>
          <button type="button" disabled={meta.page >= meta.totalPages} onClick={() => loadReports(meta.page + 1, meta.pageSize)} style={{ padding: "0.35rem 0.75rem", borderRadius: "0.35rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", cursor: "pointer" }}>Next</button>
        </div>
      </div>
    </div>
  );
}
