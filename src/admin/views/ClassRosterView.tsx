"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";

interface RosterStudentItem {
  rosterId: string;
  identityId: string;
  studentCode: string;
  name: string;
  emailLower: string;
  linked: boolean;
  linkedAt: string | null;
  status: "ACTIVE" | "REMOVED";
  addedRemark: string | null;
  removedRemark: string | null;
  removedAt: string | null;
}

interface PreviewData {
  preview: {
    summary: {
      total: number;
      linkedNow: number;
      pendingSignup: number;
      alreadyInClass: number;
      invalidEmail: number;
      duplicateInFile: number;
    };
    rows: Array<{
      rowIndex: number;
      name: string;
      emailLower: string;
      status: string;
      reason: string;
    }>;
  };
  rows: Array<{ name: string; email: string }>;
}

export function ClassRosterView({ courseId }: { courseId: string }) {
  const [course, setCourse] = useState<{ id: string; title: string; targetClass: string | null } | null>(null);
  const [students, setStudents] = useState<RosterStudentItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Add modes
  const [addMode, setAddMode] = useState<"single" | "paste" | "file">("single");
  const [singleName, setSingleName] = useState("");
  const [singleEmail, setSingleEmail] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [countAgainstSeats, setCountAgainstSeats] = useState(false);

  // Remove modal
  const [removeTarget, setRemoveTarget] = useState<RosterStudentItem | null>(null);
  const [removeRemark, setRemoveRemark] = useState("");
  const [endEnrollmentOnRemove, setEndEnrollmentOnRemove] = useState(false);

  const loadRoster = useCallback(async () => {
    setLoading(true);
    try {
      const qs = search ? `?search=${encodeURIComponent(search)}` : "";
      const res = await fetch(`/api/admin/attendance/classes/${courseId}/students${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load roster.");
      setCourse(json.data.course);
      setStudents(json.data.students || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load roster.");
    } finally {
      setLoading(false);
    }
  }, [courseId, search]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  function handleDownloadTemplate() {
    const csv = "name,email\nAgus Pratama,agus@example.com\nAngga Saputra,angga@example.com\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "smartnum-class-roster-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handlePreview(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        let res: Response;
        if (addMode === "file") {
          if (!selectedFile) throw new Error("Please select a CSV or Excel file.");
          const fd = new FormData();
          fd.append("file", selectedFile);
          res = await fetch(`/api/admin/attendance/classes/${courseId}/students`, {
            method: "POST",
            body: fd,
          });
        } else if (addMode === "paste") {
          res = await fetch(`/api/admin/attendance/classes/${courseId}/students`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "preview", pastedText }),
          });
        } else {
          res = await fetch(`/api/admin/attendance/classes/${courseId}/students`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "preview",
              rows: [{ name: singleName, email: singleEmail.trim().toLowerCase() }],
            }),
          });
        }

        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Preview failed.");
        setPreviewData(json.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Preview failed.");
      }
    });
  }

  function handleConfirmAdd() {
    if (!previewData) return;
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/attendance/classes/${courseId}/students`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "confirm",
            rows: previewData.rows,
            countAgainstSeats,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to add students.");
        setMessage(
          `Added ${json.data.addedCount} student(s) to roster (${json.data.linkedCount} linked to verified accounts).`,
        );
        setPreviewData(null);
        setSingleName("");
        setSingleEmail("");
        setPastedText("");
        setSelectedFile(null);
        loadRoster();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to add students.");
      }
    });
  }

  function handleRerunMatching() {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/attendance/classes/${courseId}/students`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "rerunMatch", dryRun: false }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Matching failed.");
        setMessage(
          `Matched ${json.data.matchedCount} verified account(s), created ${json.data.enrollmentsCreated} course enrollment(s).`,
        );
        loadRoster();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Matching failed.");
      }
    });
  }

  function handleRemoveSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!removeTarget) return;
    setError(null);

    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/attendance/classes/${courseId}/students`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "remove",
            identityId: removeTarget.identityId,
            remark: removeRemark,
            endEnrollmentOnRemove,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Remove failed.");
        setMessage(`Removed ${removeTarget.name} from active roster.`);
        setRemoveTarget(null);
        setRemoveRemark("");
        setEndEnrollmentOnRemove(false);
        loadRoster();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Remove failed.");
      }
    });
  }

  return (
    <div style={{ padding: "1.5rem", maxWidth: "1200px", margin: "0 auto" }}>
      <Link href="/admin/attendance" style={{ color: "#1d4ed8", textDecoration: "none", fontSize: "0.875rem", fontWeight: 600 }}>
        ← Back to Attendance Sheet
      </Link>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "1rem", margin: "0.5rem 0 1.25rem" }}>
        <div>
          <h1 style={{ fontSize: "1.65rem", fontWeight: 700, color: "#0b192c", margin: 0 }}>
            Class Roster — {course?.title || "Loading..."}
          </h1>
          <p style={{ color: "#475569", margin: "0.25rem 0 0", fontSize: "0.9rem" }}>
            Add students by name &amp; email. Verified SmartNum accounts link &amp; enroll automatically; unverified emails stay marked ⏳ until verified.
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button type="button" onClick={handleDownloadTemplate} style={{ padding: "0.5rem 0.9rem", borderRadius: "0.45rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", fontWeight: 600, fontSize: "0.85rem", cursor: "pointer" }}>
            ⬇ CSV Template
          </button>
          <button type="button" disabled={isPending} onClick={handleRerunMatching} style={{ padding: "0.5rem 0.9rem", borderRadius: "0.45rem", border: "none", backgroundColor: "#0b192c", color: "#fff", fontWeight: 600, fontSize: "0.85rem", cursor: "pointer" }}>
            🔄 Re-run Account Matching
          </button>
        </div>
      </div>

      {error && <div style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "0.75rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem" }}>{error}</div>}
      {message && <div style={{ backgroundColor: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", padding: "0.75rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem", fontWeight: 500 }}>{message}</div>}

      {/* Add Students Card */}
      <div style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.25rem", marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem", flexWrap: "wrap" }}>
          {[
            { id: "single", label: "+ Single Student" },
            { id: "paste", label: "📋 Paste List" },
            { id: "file", label: "📄 Upload CSV / Excel" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setAddMode(m.id as "single" | "paste" | "file");
                setPreviewData(null);
              }}
              style={{
                padding: "0.45rem 0.9rem",
                borderRadius: "0.45rem",
                border: "1px solid #cbd5e1",
                backgroundColor: addMode === m.id ? "#1d4ed8" : "#fff",
                color: addMode === m.id ? "#fff" : "#0b192c",
                fontWeight: 600,
                fontSize: "0.85rem",
                cursor: "pointer",
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        <form onSubmit={handlePreview} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {addMode === "single" && (
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <input required placeholder="Student Name" value={singleName} onChange={(e) => setSingleName(e.target.value)} style={{ flex: 1, minWidth: "200px", padding: "0.55rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
              <input required type="email" placeholder="student@email.com" value={singleEmail} onChange={(e) => setSingleEmail(e.target.value.toLowerCase())} style={{ flex: 1, minWidth: "220px", padding: "0.55rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
            </div>
          )}

          {addMode === "paste" && (
            <textarea
              required
              rows={4}
              placeholder={"Agus Pratama, agus@email.com\nAngga Saputra, angga@email.com"}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              style={{ width: "100%", padding: "0.6rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1", fontFamily: "monospace", fontSize: "0.85rem" }}
            />
          )}

          {addMode === "file" && (
            <input type="file" accept=".csv,.xlsx,.xls" onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)} />
          )}

          <div>
            <button type="submit" disabled={isPending} style={{ backgroundColor: "#f97316", color: "#fff", border: "none", padding: "0.55rem 1.15rem", borderRadius: "0.45rem", fontWeight: 600, cursor: "pointer" }}>
              {isPending ? "Checking..." : "Preview Add →"}
            </button>
          </div>
        </form>

        {previewData && (
          <div style={{ marginTop: "1.25rem", borderTop: "1px solid #e2e8f0", paddingTop: "1rem" }}>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
              <span style={{ backgroundColor: "#dcfce7", color: "#166534", padding: "0.25rem 0.65rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: 600 }}>Linked now: {previewData.preview.summary.linkedNow}</span>
              <span style={{ backgroundColor: "#fef3c7", color: "#92400e", padding: "0.25rem 0.65rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: 600 }}>Pending signup: {previewData.preview.summary.pendingSignup}</span>
              <span style={{ backgroundColor: "#f1f5f9", color: "#475569", padding: "0.25rem 0.65rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: 600 }}>Already in class: {previewData.preview.summary.alreadyInClass}</span>
              <span style={{ backgroundColor: "#fee2e2", color: "#b91c1c", padding: "0.25rem 0.65rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: 600 }}>Invalid: {previewData.preview.summary.invalidEmail}</span>
              <span style={{ backgroundColor: "#fee2e2", color: "#b91c1c", padding: "0.25rem 0.65rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: 600 }}>Duplicates: {previewData.preview.summary.duplicateInFile}</span>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem" }}>
                <input type="checkbox" checked={countAgainstSeats} onChange={(e) => setCountAgainstSeats(e.target.checked)} />
                Count against seats (decrement seatsLeft)
              </label>
              <button
                type="button"
                disabled={isPending || (previewData.preview.summary.linkedNow + previewData.preview.summary.pendingSignup === 0)}
                onClick={handleConfirmAdd}
                style={{ backgroundColor: "#1d4ed8", color: "#fff", border: "none", padding: "0.55rem 1.2rem", borderRadius: "0.45rem", fontWeight: 600, cursor: "pointer" }}
              >
                Confirm &amp; Add ({previewData.preview.summary.linkedNow + previewData.preview.summary.pendingSignup})
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Roster Table */}
      <div style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", overflowX: "auto" }}>
        <div style={{ padding: "1rem", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#0b192c" }}>
            Students ({students.length})
          </h2>
          <input
            type="search"
            placeholder="Search ID, name, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ padding: "0.45rem 0.75rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1", fontSize: "0.875rem" }}
          />
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem", textAlign: "left" }}>
          <thead style={{ backgroundColor: "#0b192c", color: "#fff" }}>
            <tr>
              <th style={{ padding: "0.75rem 1rem" }}>Student ID</th>
              <th style={{ padding: "0.75rem 1rem" }}>Name</th>
              <th style={{ padding: "0.75rem 1rem" }}>Email</th>
              <th style={{ padding: "0.75rem 1rem" }}>Account Status</th>
              <th style={{ padding: "0.75rem 1rem" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} style={{ padding: "2rem", textAlign: "center", color: "#64748b" }}>Loading roster...</td></tr>
            ) : students.length === 0 ? (
              <tr><td colSpan={5} style={{ padding: "2rem", textAlign: "center", color: "#64748b" }}>No students in this class yet.</td></tr>
            ) : (
              students.map((s) => (
                <tr key={s.rosterId} style={{ borderTop: "1px solid #e2e8f0", opacity: s.status === "REMOVED" ? 0.6 : 1 }}>
                  <td style={{ padding: "0.75rem 1rem", fontFamily: "monospace", fontWeight: 700 }}>{s.studentCode}</td>
                  <td style={{ padding: "0.75rem 1rem", fontWeight: 600 }}>{s.name}</td>
                  <td style={{ padding: "0.75rem 1rem", color: "#475569" }}>{s.emailLower}</td>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    {s.status === "REMOVED" ? (
                      <span style={{ backgroundColor: "#fee2e2", color: "#b91c1c", padding: "0.2rem 0.6rem", borderRadius: "999px", fontSize: "0.75rem", fontWeight: 700 }}>
                        Removed ({s.removedRemark})
                      </span>
                    ) : s.linked ? (
                      <span style={{ backgroundColor: "#dcfce7", color: "#166534", padding: "0.2rem 0.6rem", borderRadius: "999px", fontSize: "0.75rem", fontWeight: 700 }}>
                        ✔ Linked
                      </span>
                    ) : (
                      <span style={{ backgroundColor: "#fef3c7", color: "#92400e", padding: "0.2rem 0.6rem", borderRadius: "999px", fontSize: "0.75rem", fontWeight: 700 }}>
                        ⏳ Not signed up yet
                      </span>
                    )}
                  </td>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    {s.status === "ACTIVE" ? (
                      <button
                        type="button"
                        onClick={() => setRemoveTarget(s)}
                        style={{ backgroundColor: "#fff", border: "1px solid #fecaca", color: "#b91c1c", padding: "0.3rem 0.65rem", borderRadius: "0.35rem", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}
                      >
                        Remove
                      </button>
                    ) : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {removeTarget && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(11,25,44,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem", zIndex: 50 }}>
          <form onSubmit={handleRemoveSubmit} style={{ backgroundColor: "#fff", borderRadius: "0.75rem", padding: "1.5rem", width: "100%", maxWidth: "440px", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700 }}>Remove {removeTarget.name}</h3>
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.25rem" }}>Remark (Required) *</label>
              <textarea required minLength={3} rows={3} placeholder="Reason for removing from class..." value={removeRemark} onChange={(e) => setRemoveRemark(e.target.value)} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem" }}>
              <input type="checkbox" checked={endEnrollmentOnRemove} onChange={(e) => setEndEnrollmentOnRemove(e.target.checked)} />
              Also end course access (revoke Enrollment)
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button type="button" onClick={() => setRemoveTarget(null)} style={{ padding: "0.45rem 0.9rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1", backgroundColor: "#fff", cursor: "pointer" }}>Cancel</button>
              <button type="submit" disabled={isPending} style={{ padding: "0.45rem 0.9rem", borderRadius: "0.4rem", border: "none", backgroundColor: "#dc2626", color: "#fff", fontWeight: 600, cursor: "pointer" }}>Confirm Remove</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
