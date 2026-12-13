"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";

type BulkRowOutcome =
  | "WILL_ENROLL"
  | "WILL_UPDATE"
  | "ALREADY_ENROLLED"
  | "SKIPPED"
  | "FAILED";

interface BulkPreviewRow {
  rowIndex: number;
  email: string;
  phone: string;
  courseSlug: string;
  batchCode: string;
  requestedMode: string;
  deliveryMode: string | null;
  startDate: string | null;
  outcome: BulkRowOutcome;
  reason: string;
  userId: string | null;
  userName: string | null;
  courseId: string | null;
  courseTitle: string | null;
  batchId: string | null;
  batchName: string | null;
}

interface BulkPreviewReport {
  summary: {
    total: number;
    willEnroll: number;
    willUpdate: number;
    alreadyEnrolled: number;
    skipped: number;
    failed: number;
  };
  rows: BulkPreviewRow[];
  execution?: {
    confirmedAt: string;
    enrolledCount: number;
    updatedCount: number;
    skippedCount: number;
    failedCount: number;
  };
}

interface AuditData {
  alreadyEnrolledInCourse: Array<{
    enrollmentId: string;
    userName: string | null;
    email: string;
    phone: string | null;
    courseSlug: string;
    courseTitle: string;
    deliveryMode: string | null;
    batchName: string | null;
  }>;
  testSeriesOnlyStudents: Array<{
    userId: string;
    userName: string | null;
    email: string;
    phone: string | null;
    testSeriesTitles: string[];
  }>;
  paidOrderCandidates: Array<{
    orderId: string;
    invoiceNo: string | null;
    userName: string | null;
    email: string;
    phone: string | null;
    courseSlug: string;
    courseTitle: string;
    courseMode: string | null;
  }>;
  incompleteCourseEnrollments: Array<{
    enrollmentId: string;
    userName: string | null;
    email: string;
    phone: string | null;
    courseSlug: string;
    courseTitle: string;
    courseMode: string | null;
  }>;
}

interface BulkJobItem {
  id: string;
  fileName: string | null;
  status: string;
  createdAt: string;
  undoneAt: string | null;
  canUndo: boolean;
  summary: BulkPreviewReport["summary"] | null;
  execution: BulkPreviewReport["execution"] | null;
}

interface CourseRef {
  id: string;
  title: string;
  slug: string;
  mode: string | null;
  status: string;
}

const OUTCOME_BADGE: Record<BulkRowOutcome, { bg: string; color: string; label: string }> = {
  WILL_ENROLL: { bg: "#dcfce7", color: "#166534", label: "Will Enroll" },
  WILL_UPDATE: { bg: "#dbeafe", color: "#1d4ed8", label: "Will Update" },
  ALREADY_ENROLLED: { bg: "#f1f5f9", color: "#475569", label: "Already Enrolled" },
  SKIPPED: { bg: "#fef3c7", color: "#92400e", label: "Skipped" },
  FAILED: { bg: "#fee2e2", color: "#b91c1c", label: "Failed" },
};

export function BulkTuitionMappingView() {
  const [activeTab, setActiveTab] = useState<"upload" | "audit" | "history">("upload");
  const [audit, setAudit] = useState<AuditData | null>(null);
  const [jobs, setJobs] = useState<BulkJobItem[]>([]);
  const [courses, setCourses] = useState<CourseRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewJobId, setPreviewJobId] = useState<string | null>(null);
  const [previewReport, setPreviewReport] = useState<BulkPreviewReport | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [countAgainstSeats, setCountAgainstSeats] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/enrollments/bulk-tuition");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load bulk mapping data.");
      setAudit(json.data.audit);
      setJobs(json.data.jobs || []);
      setCourses(json.data.courses || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function initSelection(report: BulkPreviewReport) {
    const actionable = new Set<number>();
    for (const r of report.rows) {
      if (r.outcome === "WILL_ENROLL" || r.outcome === "WILL_UPDATE") {
        actionable.add(r.rowIndex);
      }
    }
    setSelectedRows(actionable);
  }

  function handleDownloadTemplate() {
    const firstSlug = courses[0]?.slug || "class-10-maths";
    const csv = `email,phone,course_slug,batch_code,mode,start_date\nstudent@example.com,9876543210,${firstSlug},,PHYSICAL,${new Date().toISOString().slice(0, 10)}\n`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "smartnum-bulk-tuition-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadNonEnrolledCsv(report: BulkPreviewReport) {
    const issueRows = report.rows.filter((r) => r.outcome === "SKIPPED" || r.outcome === "FAILED");
    const lines = [
      "row,email,phone,course_slug,outcome,reason",
      ...issueRows.map(
        (r) =>
          `${r.rowIndex},"${r.email}","${r.phone}","${r.courseSlug}",${r.outcome},"${r.reason.replace(/"/g, '""')}"`,
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bulk-tuition-skipped-failed.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleFilePreview(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please select a CSV or Excel file first.");
      return;
    }
    setError(null);
    setSuccessMsg(null);

    startTransition(async () => {
      try {
        const fd = new FormData();
        fd.append("file", selectedFile);
        const res = await fetch("/api/admin/enrollments/bulk-tuition/preview", {
          method: "POST",
          body: fd,
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to parse file.");
        setPreviewJobId(json.data.jobId);
        setPreviewReport(json.data.report);
        initSelection(json.data.report);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Preview failed.");
      }
    });
  }

  function handlePreviewDbCandidates(
    rows: Array<{ email: string; phone?: string | null; courseSlug: string; mode: string }>,
    label: string,
  ) {
    if (rows.length === 0) return;
    setError(null);
    setSuccessMsg(null);

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/enrollments/bulk-tuition/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: label,
            rows: rows.map((r, i) => ({
              rowIndex: i + 1,
              email: r.email,
              phone: r.phone ?? "",
              courseSlug: r.courseSlug,
              mode: r.mode,
            })),
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to generate preview.");
        setPreviewJobId(json.data.jobId);
        setPreviewReport(json.data.report);
        initSelection(json.data.report);
        setActiveTab("upload");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Preview failed.");
      }
    });
  }

  function handleConfirm() {
    if (!previewJobId) return;
    setError(null);

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/enrollments/bulk-tuition/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jobId: previewJobId,
            selectedRowIndices: Array.from(selectedRows),
            countAgainstSeats,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to confirm mapping.");
        setPreviewReport(json.data.report);
        setSuccessMsg(
          `Confirmed! Enrolled ${json.data.report.execution.enrolledCount} new, updated ${json.data.report.execution.updatedCount} existing.`,
        );
        loadData();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Confirmation failed.");
      }
    });
  }

  function handleUndo(jobId: string) {
    setError(null);
    setSuccessMsg(null);

    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/enrollments/bulk-tuition/${jobId}/undo`, {
          method: "POST",
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Undo failed.");
        setSuccessMsg("Bulk mapping job undone and enrollments reverted.");
        loadData();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Undo failed.");
      }
    });
  }

  function toggleRow(rowIndex: number) {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  }

  return (
    <div style={{ padding: "1.5rem", maxWidth: "1280px", margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <Link
          href="/admin/enrollments"
          style={{ color: "#2563eb", textDecoration: "none", fontSize: "0.875rem", fontWeight: 600 }}
        >
          ← Back to Learners &amp; Enrolments
        </Link>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "1rem", marginTop: "0.5rem" }}>
          <div>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
              Bulk Tuition Mapping
            </h1>
            <p style={{ color: "#475569", margin: "0.25rem 0 0", fontSize: "0.9375rem" }}>
              Map offline centre students to physical/hybrid tuition batches. Creates no orders or revenue, is idempotent, and can be undone within 24 hours.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            style={{
              backgroundColor: "#f8fafc",
              color: "#0f172a",
              border: "1px solid #cbd5e1",
              padding: "0.5rem 1rem",
              borderRadius: "0.5rem",
              fontWeight: 600,
              fontSize: "0.875rem",
              cursor: "pointer",
            }}
          >
            ⬇ Download Sample CSV
          </button>
        </div>
      </div>

      {error && (
        <div style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "0.875rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem", fontSize: "0.9375rem" }}>
          {error}
        </div>
      )}

      {successMsg && (
        <div style={{ backgroundColor: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", padding: "0.875rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem", fontSize: "0.9375rem", fontWeight: 500 }}>
          {successMsg}
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: "flex", gap: "0.5rem", borderBottom: "1px solid #e2e8f0", marginBottom: "1.5rem" }}>
        {[
          { key: "upload", label: "1. CSV / Excel Upload & Preview" },
          { key: "audit", label: "2. Review Existing DB Data" },
          { key: "history", label: `3. Job History & Undo (${jobs.length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as "upload" | "audit" | "history")}
            style={{
              padding: "0.75rem 1.25rem",
              border: "none",
              background: "none",
              cursor: "pointer",
              fontWeight: 600,
              fontSize: "0.9375rem",
              color: activeTab === tab.key ? "#2563eb" : "#64748b",
              borderBottom: activeTab === tab.key ? "2px solid #2563eb" : "2px solid transparent",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "upload" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <form
            onSubmit={handleFilePreview}
            style={{
              backgroundColor: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "0.75rem",
              padding: "1.5rem",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "1rem",
            }}
          >
            <div>
              <label style={{ display: "block", fontWeight: 600, color: "#0f172a", marginBottom: "0.35rem" }}>
                Upload Student Sheet (.csv, .xlsx, .xls)
              </label>
              <p style={{ margin: "0 0 0.75rem", fontSize: "0.85rem", color: "#64748b" }}>
                Columns: <code>email</code> or <code>phone</code>, <code>course_slug</code> (or <code>batch_code</code>), <code>mode</code> (PHYSICAL / HYBRID / ONLINE), <code>start_date</code>.
              </p>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                style={{ fontSize: "0.875rem" }}
              />
            </div>

            <button
              type="submit"
              disabled={isPending || !selectedFile}
              style={{
                backgroundColor: "#ea580c",
                color: "#ffffff",
                border: "none",
                padding: "0.65rem 1.25rem",
                borderRadius: "0.5rem",
                fontWeight: 600,
                cursor: isPending || !selectedFile ? "not-allowed" : "pointer",
                opacity: isPending || !selectedFile ? 0.6 : 1,
              }}
            >
              {isPending ? "Analysing..." : "Preview Mapping →"}
            </button>
          </form>

          {previewReport && (
            <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.5rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem" }}>
                <h2 style={{ margin: 0, fontSize: "1.125rem", fontWeight: 700, color: "#0f172a" }}>
                  {previewReport.execution ? "Execution Result" : "Preview Review"}
                </h2>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <span style={{ backgroundColor: "#dcfce7", color: "#166534", padding: "0.25rem 0.65rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: 600 }}>
                    Will Enroll: {previewReport.summary.willEnroll}
                  </span>
                  <span style={{ backgroundColor: "#dbeafe", color: "#1d4ed8", padding: "0.25rem 0.65rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: 600 }}>
                    Will Update: {previewReport.summary.willUpdate}
                  </span>
                  <span style={{ backgroundColor: "#f1f5f9", color: "#475569", padding: "0.25rem 0.65rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: 600 }}>
                    Already Enrolled: {previewReport.summary.alreadyEnrolled}
                  </span>
                  <span style={{ backgroundColor: "#fef3c7", color: "#92400e", padding: "0.25rem 0.65rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: 600 }}>
                    Skipped: {previewReport.summary.skipped}
                  </span>
                  <span style={{ backgroundColor: "#fee2e2", color: "#b91c1c", padding: "0.25rem 0.65rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: 600 }}>
                    Failed: {previewReport.summary.failed}
                  </span>
                </div>
              </div>

              <div style={{ overflowX: "auto", maxHeight: "420px", border: "1px solid #e2e8f0", borderRadius: "0.5rem" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem", textAlign: "left" }}>
                  <thead style={{ backgroundColor: "#f8fafc", position: "sticky", top: 0 }}>
                    <tr>
                      <th style={{ padding: "0.65rem" }}>Select</th>
                      <th style={{ padding: "0.65rem" }}>Row</th>
                      <th style={{ padding: "0.65rem" }}>Student</th>
                      <th style={{ padding: "0.65rem" }}>Course / Batch</th>
                      <th style={{ padding: "0.65rem" }}>Mode</th>
                      <th style={{ padding: "0.65rem" }}>Status</th>
                      <th style={{ padding: "0.65rem" }}>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewReport.rows.map((r) => {
                      const canSelect = (r.outcome === "WILL_ENROLL" || r.outcome === "WILL_UPDATE") && !previewReport.execution;
                      const badge = OUTCOME_BADGE[r.outcome];
                      return (
                        <tr key={r.rowIndex} style={{ borderTop: "1px solid #e2e8f0" }}>
                          <td style={{ padding: "0.65rem" }}>
                            {canSelect ? (
                              <input
                                type="checkbox"
                                checked={selectedRows.has(r.rowIndex)}
                                onChange={() => toggleRow(r.rowIndex)}
                              />
                            ) : (
                              "—"
                            )}
                          </td>
                          <td style={{ padding: "0.65rem", color: "#64748b" }}>#{r.rowIndex}</td>
                          <td style={{ padding: "0.65rem" }}>
                            <div style={{ fontWeight: 600, color: "#0f172a" }}>{r.userName || "Unmatched"}</div>
                            <div style={{ fontSize: "0.8rem", color: "#64748b" }}>{r.email || r.phone}</div>
                          </td>
                          <td style={{ padding: "0.65rem" }}>
                            <div style={{ fontWeight: 500 }}>{r.courseTitle || r.courseSlug || "—"}</div>
                            {r.batchName && <div style={{ fontSize: "0.78rem", color: "#64748b" }}>Batch: {r.batchName}</div>}
                          </td>
                          <td style={{ padding: "0.65rem" }}>{r.deliveryMode || r.requestedMode}</td>
                          <td style={{ padding: "0.65rem" }}>
                            <span style={{ backgroundColor: badge.bg, color: badge.color, padding: "0.2rem 0.55rem", borderRadius: "999px", fontSize: "0.75rem", fontWeight: 600 }}>
                              {badge.label}
                            </span>
                          </td>
                          <td style={{ padding: "0.65rem", color: "#475569", fontSize: "0.82rem" }}>{r.reason}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", marginTop: "1rem" }}>
                {(previewReport.summary.skipped > 0 || previewReport.summary.failed > 0) ? (
                  <button
                    type="button"
                    onClick={() => handleDownloadNonEnrolledCsv(previewReport)}
                    style={{
                      backgroundColor: "#f8fafc",
                      color: "#0f172a",
                      border: "1px solid #cbd5e1",
                      padding: "0.5rem 0.9rem",
                      borderRadius: "0.5rem",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    ⬇ Export Skipped / Failed CSV
                  </button>
                ) : <div />}

                {!previewReport.execution && (
                  <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                    <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.875rem", color: "#334155", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={countAgainstSeats}
                        onChange={(e) => setCountAgainstSeats(e.target.checked)}
                      />
                      Count against physical seats (decrement seatsLeft)
                    </label>

                    <button
                      type="button"
                      disabled={isPending || selectedRows.size === 0}
                      onClick={handleConfirm}
                      style={{
                        backgroundColor: "#2563eb",
                        color: "#ffffff",
                        border: "none",
                        padding: "0.65rem 1.25rem",
                        borderRadius: "0.5rem",
                        fontWeight: 600,
                        cursor: isPending || selectedRows.size === 0 ? "not-allowed" : "pointer",
                        opacity: isPending || selectedRows.size === 0 ? 0.6 : 1,
                      }}
                    >
                      {isPending ? "Applying..." : `Confirm & Apply (${selectedRows.size} selected)`}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "audit" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1rem" }}>
          {loading || !audit ? (
            <div style={{ padding: "2rem", color: "#64748b" }}>Loading database audit...</div>
          ) : (
            <>
              <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.25rem" }}>
                <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#166534", textTransform: "uppercase" }}>Already Mapped (Course)</div>
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "#0f172a", margin: "0.25rem 0" }}>{audit.alreadyEnrolledInCourse.length}</div>
                <p style={{ fontSize: "0.85rem", color: "#64748b", margin: 0 }}>Students with active Course enrollments and deliveryMode set. No action needed.</p>
              </div>

              <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.25rem" }}>
                <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#92400e", textTransform: "uppercase" }}>Test-Series-Only (Excluded)</div>
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "#0f172a", margin: "0.25rem 0" }}>{audit.testSeriesOnlyStudents.length}</div>
                <p style={{ fontSize: "0.85rem", color: "#64748b", margin: 0 }}>Enrolled only in Test Series. Automatically excluded from classroom attendance.</p>
              </div>

              <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.25rem" }}>
                <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#2563eb", textTransform: "uppercase" }}>Paid Course Orders (No Enrollment)</div>
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "#0f172a", margin: "0.25rem 0" }}>{audit.paidOrderCandidates.length}</div>
                <p style={{ fontSize: "0.85rem", color: "#64748b", margin: "0 0 0.75rem" }}>Students who paid for a Course order without an active enrollment row.</p>
                {audit.paidOrderCandidates.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handlePreviewDbCandidates(
                        audit.paidOrderCandidates.map((c) => ({
                          email: c.email,
                          phone: c.phone,
                          courseSlug: c.courseSlug,
                          mode: c.courseMode === "ONLINE" ? "ONLINE" : "PHYSICAL",
                        })),
                        "paid-order-candidates",
                      )
                    }
                    style={{ backgroundColor: "#2563eb", color: "#fff", border: "none", padding: "0.45rem 0.85rem", borderRadius: "0.4rem", fontSize: "0.82rem", fontWeight: 600, cursor: "pointer" }}
                  >
                    Preview Candidates →
                  </button>
                )}
              </div>

              <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.25rem" }}>
                <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#ea580c", textTransform: "uppercase" }}>Missing Delivery Mode</div>
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "#0f172a", margin: "0.25rem 0" }}>{audit.incompleteCourseEnrollments.length}</div>
                <p style={{ fontSize: "0.85rem", color: "#64748b", margin: "0 0 0.75rem" }}>Existing Course enrollments missing `deliveryMode` (needed for attendance eligibility).</p>
                {audit.incompleteCourseEnrollments.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handlePreviewDbCandidates(
                        audit.incompleteCourseEnrollments.map((c) => ({
                          email: c.email,
                          phone: c.phone,
                          courseSlug: c.courseSlug,
                          mode: c.courseMode === "ONLINE" ? "ONLINE" : "PHYSICAL",
                        })),
                        "incomplete-delivery-mode-fix",
                      )
                    }
                    style={{ backgroundColor: "#ea580c", color: "#fff", border: "none", padding: "0.45rem 0.85rem", borderRadius: "0.4rem", fontSize: "0.82rem", fontWeight: 600, cursor: "pointer" }}
                  >
                    Preview Mode Fix →
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === "history" && (
        <div style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem", textAlign: "left" }}>
            <thead style={{ backgroundColor: "#f8fafc" }}>
              <tr>
                <th style={{ padding: "0.75rem 1rem" }}>Created</th>
                <th style={{ padding: "0.75rem 1rem" }}>Source / File</th>
                <th style={{ padding: "0.75rem 1rem" }}>Status</th>
                <th style={{ padding: "0.75rem 1rem" }}>Results</th>
                <th style={{ padding: "0.75rem 1rem" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: "2rem", textAlign: "center", color: "#64748b" }}>
                    No bulk tuition mapping jobs yet.
                  </td>
                </tr>
              ) : (
                jobs.map((job) => (
                  <tr key={job.id} style={{ borderTop: "1px solid #e2e8f0" }}>
                    <td style={{ padding: "0.75rem 1rem", color: "#475569" }}>
                      {new Date(job.createdAt).toLocaleString()}
                    </td>
                    <td style={{ padding: "0.75rem 1rem", fontWeight: 600, color: "#0f172a" }}>
                      {job.fileName || "Manual / DB Batch"}
                    </td>
                    <td style={{ padding: "0.75rem 1rem" }}>
                      <span
                        style={{
                          padding: "0.2rem 0.6rem",
                          borderRadius: "999px",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          backgroundColor:
                            job.status === "COMPLETED"
                              ? "#dcfce7"
                              : job.status === "UNDONE"
                                ? "#fef3c7"
                                : "#f1f5f9",
                          color:
                            job.status === "COMPLETED"
                              ? "#166534"
                              : job.status === "UNDONE"
                                ? "#92400e"
                                : "#475569",
                        }}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td style={{ padding: "0.75rem 1rem", color: "#475569" }}>
                      {job.execution
                        ? `Enrolled: ${job.execution.enrolledCount}, Updated: ${job.execution.updatedCount}, Skipped: ${job.execution.skippedCount}`
                        : job.summary
                          ? `Preview: ${job.summary.willEnroll} enroll, ${job.summary.skipped} skipped`
                          : "—"}
                    </td>
                    <td style={{ padding: "0.75rem 1rem" }}>
                      {job.canUndo ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleUndo(job.id)}
                          style={{
                            backgroundColor: "#fff7ed",
                            color: "#c2410c",
                            border: "1px solid #fdba74",
                            padding: "0.35rem 0.75rem",
                            borderRadius: "0.4rem",
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          ↺ Undo (24h)
                        </button>
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: "0.8rem" }}>—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
