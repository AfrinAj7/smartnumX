"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { QrScannerModal } from "@/web-client/components/attendance/QrScannerModal";

interface StudentSummaryData {
  overview: {
    conducted: number;
    attended: number;
    missed: number;
    leaveApproved: number;
    pct: number;
    thisMonthPct: number;
  };
  openSessions: Array<{
    id: string;
    title: string;
    courseId: string;
    courseTitle: string;
    startsAt: string;
    endsAt: string;
    alreadyMarked: boolean;
  }>;
  history: Array<{
    sessionId: string;
    title: string;
    courseId: string;
    courseTitle: string;
    startsAt: string;
    endsAt: string;
    sessionStatus: string;
    effectiveStatus: "PRESENT" | "LATE" | "ABSENT" | "LEAVE_APPROVED" | "UNMARKED";
    markedAt: string | null;
    method: string | null;
  }>;
}

const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  PRESENT: { bg: "#dcfce7", color: "#166534", label: "Present" },
  LATE: { bg: "#fef3c7", color: "#92400e", label: "Late" },
  ABSENT: { bg: "#fee2e2", color: "#b91c1c", label: "Absent" },
  LEAVE_APPROVED: { bg: "#dbeafe", color: "#1d4ed8", label: "Leave Approved" },
  UNMARKED: { bg: "#f1f5f9", color: "#64748b", label: "Open / Unmarked" },
};

export function StudentAttendanceView() {
  const [data, setData] = useState<StudentSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scanMsg, setScanMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [markMode, setMarkMode] = useState<"qr" | "code">("qr");
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [code, setCode] = useState("");
  const [isPending, startTransition] = useTransition();

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/student/attendance/summary");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Unable to load attendance.");
      setData(json.data);
      if (json.data.openSessions?.length > 0 && !selectedSessionId) {
        setSelectedSessionId(json.data.openSessions[0].id);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load attendance.");
    } finally {
      setLoading(false);
    }
  }, [selectedSessionId]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  function submitScan(payload: { token?: string; code?: string; sessionId?: string }) {
    setScanMsg(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/student/attendance/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok) {
          setScanMsg({ ok: false, text: json.error || "Could not mark attendance." });
          return;
        }
        setScanMsg({ ok: true, text: json.data.message || "Attendance marked successfully!" });
        setCode("");
        loadSummary();
      } catch {
        setScanMsg({ ok: false, text: "Network error while marking attendance." });
      }
    });
  }

  return (
    <div style={{ padding: "1.5rem", maxWidth: "1100px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem" }}>
        <div>
          <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>
            Centre Tuition
          </span>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#0f172a", margin: "0.2rem 0 0" }}>
            My Attendance
          </h1>
        </div>
        <Link
          href="/dashboard/attendance/leave"
          style={{
            backgroundColor: "#f8fafc",
            color: "#0f172a",
            border: "1px solid #cbd5e1",
            padding: "0.55rem 1rem",
            borderRadius: "0.5rem",
            textDecoration: "none",
            fontWeight: 600,
            fontSize: "0.875rem",
          }}
        >
          📝 Leave Requests →
        </Link>
      </div>

      {error && (
        <div style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "0.875rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      {loading && !data ? (
        <div style={{ color: "#64748b" }}>Loading your attendance...</div>
      ) : data ? (
        <>
          {/* Overview Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "0.85rem", marginBottom: "1.5rem" }}>
            {[
              { label: "Conducted", value: data.overview.conducted, color: "#0f172a" },
              { label: "Attended", value: data.overview.attended, color: "#166534" },
              { label: "Missed", value: data.overview.missed, color: "#b91c1c" },
              { label: "Overall %", value: `${data.overview.pct}%`, color: "#2563eb" },
              { label: "This Month %", value: `${data.overview.thisMonthPct}%`, color: "#ea580c" },
            ].map((card) => (
              <div key={card.label} style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1rem" }}>
                <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>{card.label}</div>
                <div style={{ fontSize: "1.65rem", fontWeight: 700, color: card.color, marginTop: "0.25rem" }}>{card.value}</div>
              </div>
            ))}
          </div>

          {/* Mark Attendance Card */}
          <div style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.85rem", padding: "1.25rem", marginBottom: "1.5rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "#0f172a" }}>Mark Classroom Attendance</h2>
                <p style={{ margin: "0.2rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                  Scan the classroom QR code or enter the 6-digit code shown on screen.
                </p>
              </div>
              <div style={{ display: "flex", gap: "0.4rem" }}>
                <button
                  type="button"
                  onClick={() => setMarkMode("qr")}
                  style={{
                    padding: "0.45rem 0.9rem",
                    borderRadius: "0.45rem",
                    border: "1px solid #cbd5e1",
                    backgroundColor: markMode === "qr" ? "#0f172a" : "#fff",
                    color: markMode === "qr" ? "#fff" : "#0f172a",
                    fontWeight: 600,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                  }}
                >
                  📷 Scan QR
                </button>
                <button
                  type="button"
                  onClick={() => setMarkMode("code")}
                  style={{
                    padding: "0.45rem 0.9rem",
                    borderRadius: "0.45rem",
                    border: "1px solid #cbd5e1",
                    backgroundColor: markMode === "code" ? "#0f172a" : "#fff",
                    color: markMode === "code" ? "#fff" : "#0f172a",
                    fontWeight: 600,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                  }}
                >
                  🔢 Enter 6-Digit Code
                </button>
              </div>
            </div>

            {scanMsg && (
              <div style={{
                padding: "0.75rem 1rem",
                borderRadius: "0.5rem",
                marginBottom: "1rem",
                fontWeight: 600,
                fontSize: "0.9rem",
                backgroundColor: scanMsg.ok ? "#f0fdf4" : "#fef2f2",
                border: `1px solid ${scanMsg.ok ? "#bbf7d0" : "#fecaca"}`,
                color: scanMsg.ok ? "#166534" : "#b91c1c",
              }}>
                {scanMsg.text}
              </div>
            )}

            {markMode === "qr" ? (
              <button
                type="button"
                disabled={isPending}
                onClick={() => setScannerOpen(true)}
                style={{
                  backgroundColor: "#2563eb",
                  color: "#fff",
                  border: "none",
                  padding: "0.75rem 1.5rem",
                  borderRadius: "0.5rem",
                  fontWeight: 700,
                  fontSize: "0.95rem",
                  cursor: "pointer",
                }}
              >
                Open Camera Scanner →
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitScan({ sessionId: selectedSessionId, code });
                }}
                style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
              >
                {data.openSessions.length === 0 && (
                  <div style={{ backgroundColor: "#fff7ed", border: "1px solid #fdba74", color: "#9a3412", padding: "0.65rem 0.9rem", borderRadius: "0.45rem", fontSize: "0.875rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                    <span>
                      No live (<strong>OPEN</strong>) session is currently active for your enrolled course. Ask your teacher to click <strong>Start</strong> on a session, then click Refresh.
                    </span>
                    <button
                      type="button"
                      onClick={() => loadSummary()}
                      style={{ backgroundColor: "#ffffff", color: "#0f172a", border: "1px solid #cbd5e1", padding: "0.3rem 0.7rem", borderRadius: "0.35rem", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}
                    >
                      ↻ Refresh
                    </button>
                  </div>
                )}

                <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
                  <select
                    required
                    disabled={data.openSessions.length === 0}
                    value={selectedSessionId}
                    onChange={(e) => setSelectedSessionId(e.target.value)}
                    style={{ padding: "0.55rem 0.75rem", borderRadius: "0.45rem", border: "1px solid #cbd5e1", minWidth: "240px", backgroundColor: data.openSessions.length === 0 ? "#f1f5f9" : "#fff" }}
                  >
                    {data.openSessions.length === 0 ? (
                      <option value="">No open session available</option>
                    ) : (
                      data.openSessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.courseTitle} — {s.title} {s.alreadyMarked ? "(Marked)" : ""}
                        </option>
                      ))
                    )}
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    disabled={data.openSessions.length === 0}
                    placeholder="6-digit code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    style={{ padding: "0.55rem 0.75rem", borderRadius: "0.45rem", border: "1px solid #cbd5e1", width: "150px", fontFamily: "monospace", fontSize: "1rem", letterSpacing: "0.15em", backgroundColor: data.openSessions.length === 0 ? "#f1f5f9" : "#fff" }}
                  />
                  <button
                    type="submit"
                    disabled={isPending || data.openSessions.length === 0 || code.length !== 6}
                    style={{
                      backgroundColor: "#ea580c",
                      color: "#fff",
                      border: "none",
                      padding: "0.55rem 1.15rem",
                      borderRadius: "0.45rem",
                      fontWeight: 600,
                      cursor: isPending || data.openSessions.length === 0 || code.length !== 6 ? "not-allowed" : "pointer",
                      opacity: isPending || data.openSessions.length === 0 || code.length !== 6 ? 0.6 : 1,
                    }}
                  >
                    {isPending ? "Submitting..." : "Mark Present"}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* History Table */}
          <div style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.85rem", overflowX: "auto" }}>
            <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid #e2e8f0" }}>
              <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>Session Attendance History</h2>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem", textAlign: "left" }}>
              <thead style={{ backgroundColor: "#f8fafc" }}>
                <tr>
                  <th style={{ padding: "0.75rem 1rem" }}>Date &amp; Time</th>
                  <th style={{ padding: "0.75rem 1rem" }}>Course / Session</th>
                  <th style={{ padding: "0.75rem 1rem" }}>Status</th>
                  <th style={{ padding: "0.75rem 1rem" }}>Marked At</th>
                </tr>
              </thead>
              <tbody>
                {data.history.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ padding: "2rem", textAlign: "center", color: "#64748b" }}>
                      No classroom sessions recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.history.map((h) => {
                    const chip = STATUS_STYLE[h.effectiveStatus] || STATUS_STYLE.UNMARKED;
                    return (
                      <tr key={h.sessionId} style={{ borderTop: "1px solid #e2e8f0" }}>
                        <td style={{ padding: "0.75rem 1rem", color: "#475569" }}>
                          <div>{new Date(h.startsAt).toLocaleDateString()}</div>
                          <div style={{ fontSize: "0.78rem" }}>
                            {new Date(h.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </div>
                        </td>
                        <td style={{ padding: "0.75rem 1rem" }}>
                          <div style={{ fontWeight: 600, color: "#0f172a" }}>{h.title}</div>
                          <div style={{ fontSize: "0.78rem", color: "#64748b" }}>{h.courseTitle}</div>
                        </td>
                        <td style={{ padding: "0.75rem 1rem" }}>
                          <span style={{ backgroundColor: chip.bg, color: chip.color, padding: "0.22rem 0.65rem", borderRadius: "999px", fontSize: "0.75rem", fontWeight: 700 }}>
                            {chip.label}
                          </span>
                        </td>
                        <td style={{ padding: "0.75rem 1rem", color: "#64748b" }}>
                          {h.markedAt ? new Date(h.markedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {scannerOpen && (
        <QrScannerModal
          onDetected={(token) => {
            setScannerOpen(false);
            submitScan({ token });
          }}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
}
