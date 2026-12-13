"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import type { AttendanceSheetData, SheetStudentRow } from "@/server/attendance/sheet-service";
import { AttendanceSwipeView } from "./AttendanceSwipeView";
import { DbLoader } from "@/components/ui/DbLoader";

interface CourseOption {
  id: string;
  title: string;
  targetClass: string | null;
}

interface AttendanceSheetViewProps {
  initialCourses?: CourseOption[];
  initialSheetData?: AttendanceSheetData | null;
  initialCourseId?: string;
  initialDate?: string;
}

export function AttendanceSheetView({
  initialCourses,
  initialSheetData = null,
  initialCourseId,
  initialDate,
}: AttendanceSheetViewProps = {}) {
  const [courses, setCourses] = useState<CourseOption[]>(initialCourses ?? []);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    initialCourseId ?? initialCourses?.[0]?.id ?? "",
  );
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    if (initialDate) return initialDate;
    // Current IST / local YYYY-MM-DDTHH:mm
    const now = new Date();
    now.setSeconds(0, 0);
    const tzOffset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffset).toISOString().slice(0, 16);
  });

  const [sheetData, setSheetData] = useState<AttendanceSheetData | null>(initialSheetData);
  const [loading, setLoading] = useState<boolean>(!initialSheetData);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // QR Modal State
  const [showQrModal, setShowQrModal] = useState<boolean>(false);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [qrSixDigitCode, setQrSixDigitCode] = useState<string>("");
  const [qrSecondsLeft, setQrSecondsLeft] = useState<number>(30);
  const [qrLoading, setQrLoading] = useState<boolean>(false);

  // Add / Override Student Modal State
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [addMode, setAddMode] = useState<"CLASS" | "TODAY">("CLASS");
  const [addName, setAddName] = useState<string>("");
  const [addEmail, setAddEmail] = useState<string>("");
  const [addRemark, setAddRemark] = useState<string>("");

  // Remove / Exclude Remark Modal State
  const [excludeTarget, setExcludeTarget] = useState<SheetStudentRow | null>(null);
  const [excludeType, setExcludeType] = useState<"TODAY" | "CLASS">("TODAY");
  const [excludeRemark, setExcludeRemark] = useState<string>("");
  const [endEnrollment, setEndEnrollment] = useState<boolean>(false);

  // Swipe Mode State
  const [showSwipeMode, setShowSwipeMode] = useState<boolean>(false);

  // 1. Fetch available Courses on mount (skip if server-provided)
  useEffect(() => {
    if (initialCourses && initialCourses.length > 0) return;
    fetch("/api/admin/attendance/classes")
      .then((r) => r.json())
      .then((json) => {
        const list: Array<{ id: string; title: string; targetClass?: string | null }> =
          json.data || [];
        const mapped = list.map((c) => ({
          id: c.id,
          title: c.title,
          targetClass: c.targetClass || "10",
        }));
        setCourses(mapped);
        setSelectedCourseId((prev) => (prev ? prev : mapped[0]?.id || ""));
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load courses.");
      });
  }, [initialCourses]);

  // 2. Fetch or create sheet whenever course or date changes
  const loadSheet = useCallback(
    (courseId: string, dt: string) => {
      if (!courseId) return;
      setLoading(true);
      setError(null);
      fetch(`/api/admin/attendance/sheet?courseId=${courseId}&dateTime=${encodeURIComponent(dt)}`)
        .then((r) => r.json())
        .then((json) => {
          if (json.error) throw new Error(json.error);
          setSheetData(json.data);
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : "Failed to load attendance sheet.");
        })
        .finally(() => setLoading(false));
    },
    [],
  );

  useEffect(() => {
    if (!selectedCourseId) return;
    // Skip redundant initial fetch if server already provided data for this course+date
    if (
      initialSheetData &&
      selectedCourseId === initialCourseId &&
      selectedDate === initialDate
    ) {
      return;
    }
    loadSheet(selectedCourseId, selectedDate);
  }, [selectedCourseId, selectedDate, loadSheet, initialSheetData, initialCourseId, initialDate]);

  // Status toggle handler: cycles Not marked (null) -> PRESENT -> ABSENT -> null
  const handleToggleStatus = (student: SheetStudentRow) => {
    if (!sheetData) return;
    let nextStatus: "PRESENT" | "ABSENT" | null = null;
    if (student.status === null) nextStatus = "PRESENT";
    else if (student.status === "PRESENT") nextStatus = "ABSENT";
    else if (student.status === "ABSENT") nextStatus = null;

    // Optimistic UI update
    setSheetData((prev) => {
      if (!prev) return prev;
      const updatedStudents = prev.students.map((s) =>
        s.identityId === student.identityId
          ? {
              ...s,
              status: nextStatus,
              method: nextStatus ? ("TEACHER_TAP" as const) : null,
              markedAt: nextStatus ? new Date() : null,
            }
          : s,
      );
      let p = 0,
        a = 0,
        nm = 0;
      for (const st of updatedStudents) {
        if (st.status === "PRESENT") p++;
        else if (st.status === "ABSENT") a++;
        else nm++;
      }
      const total = updatedStudents.length;
      return {
        ...prev,
        counts: {
          total,
          present: p,
          absent: a,
          notMarked: nm,
          attendancePct: total > 0 ? Math.round((p / total) * 1000) / 10 : 0,
        },
        students: updatedStudents,
      };
    });

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/attendance/sheet/mark", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: sheetData.session.id,
            identityId: student.identityId,
            status: nextStatus,
            method: "TEACHER_TAP",
          }),
        });
        const json = await res.json();
        if (json.error) throw new Error(json.error);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update mark.");
        loadSheet(selectedCourseId, selectedDate);
      }
    });
  };

  // Mark all present
  const handleMarkAllPresent = () => {
    if (!sheetData) return;
    if (!confirm("Are you sure you want to mark all unmarked students as Present?")) return;

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/attendance/sheet/mark-all-present", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: sheetData.session.id }),
        });
        const json = await res.json();
        if (json.error) throw new Error(json.error);
        setSuccessMsg(`Marked ${json.data.markedCount} students present!`);
        setTimeout(() => setSuccessMsg(null), 3000);
        loadSheet(selectedCourseId, selectedDate);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to mark all present.");
      }
    });
  };

  // Finish session (marks remaining absent)
  const handleFinishSession = () => {
    if (!sheetData) return;
    if (
      !confirm(
        `Finalize attendance for ${sheetData.session.courseTitle}?\nAny remaining unmarked students will be marked Absent.`,
      )
    )
      return;

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/attendance/sheet/finish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: sheetData.session.id }),
        });
        const json = await res.json();
        if (json.error) throw new Error(json.error);
        setSuccessMsg("Attendance session finalized successfully.");
        setTimeout(() => setSuccessMsg(null), 3000);
        loadSheet(selectedCourseId, selectedDate);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to finish session.");
      }
    });
  };

  // Export sheet
  const handleExport = (format: "xlsx" | "csv") => {
    if (!sheetData) return;
    window.location.href = `/api/admin/attendance/sheet/export?sessionId=${sheetData.session.id}&format=${format}`;
  };

  // QR Modal Poll & Refresh
  useEffect(() => {
    if (!showQrModal || !sheetData?.session?.id) return;

    const currentSessionId = sheetData.session.id;

    const fetchQrToken = async () => {
      try {
        setQrLoading(true);
        const res = await fetch(`/api/admin/attendance/sheet/qr?sessionId=${currentSessionId}`);
        const json = await res.json();
        if (json.error) throw new Error(json.error);

        setQrSixDigitCode(json.data.code);
        const dataUrl = await QRCode.toDataURL(json.data.qrUrl, {
          width: 300,
          margin: 2,
          color: { dark: "#0b192c", light: "#ffffff" },
        });
        setQrCodeUrl(dataUrl);

        const expMs = new Date(json.data.expiresAt).getTime() - Date.now();
        setQrSecondsLeft(Math.max(1, Math.round(expMs / 1000)));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to generate QR.");
      } finally {
        setQrLoading(false);
      }
    };

    fetchQrToken();
    const interval = setInterval(fetchQrToken, 28000);

    const countdown = setInterval(() => {
      setQrSecondsLeft((prev) => (prev > 0 ? prev - 1 : 30));
    }, 1000);

    // Also poll attendance sheet every 5 seconds so live QR scans appear automatically
    const liveRosterPoll = setInterval(() => {
      fetch(`/api/admin/attendance/sheet?sessionId=${currentSessionId}`)
        .then((r) => r.json())
        .then((json) => {
          if (json.data) setSheetData(json.data);
        })
        .catch(() => {});
    }, 5000);

    return () => {
      clearInterval(interval);
      clearInterval(countdown);
      clearInterval(liveRosterPoll);
    };
  }, [showQrModal, sheetData?.session?.id]);

  // Submit Add Student Modal
  const handleAddStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetData) return;
    if (!addName.trim() || !addEmail.trim()) {
      alert("Name and email are required.");
      return;
    }

    startTransition(async () => {
      try {
        if (addMode === "CLASS") {
          // Add to class roster permanently
          const res = await fetch(
            `/api/admin/attendance/classes/${sheetData.session.courseId}/students`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "confirm",
                rows: [{ name: addName.trim(), email: addEmail.trim() }],
                addedRemark: addRemark.trim() || "Added via Attendance Sheet",
              }),
            },
          );
          const json = await res.json();
          if (json.error) throw new Error(json.error);
        } else {
          // Today only override
          // First create or get identity
          const resIdent = await fetch(
            `/api/admin/attendance/classes/${sheetData.session.courseId}/students`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "confirm",
                rows: [{ name: addName.trim(), email: addEmail.trim() }],
                addedRemark: "Temporary guest for session override",
              }),
            },
          );
          const jsonIdent = await resIdent.json();
          if (jsonIdent.error) throw new Error(jsonIdent.error);
          const identityId = jsonIdent.data?.results?.[0]?.identityId;

          if (identityId) {
            await fetch("/api/admin/attendance/sheet/override", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                sessionId: sheetData.session.id,
                identityId,
                type: "ADD",
                remark: addRemark.trim() || "Guest student for today",
              }),
            });
          }
        }

        setShowAddModal(false);
        setAddName("");
        setAddEmail("");
        setAddRemark("");
        setSuccessMsg("Student added successfully!");
        setTimeout(() => setSuccessMsg(null), 3000);
        loadSheet(selectedCourseId, selectedDate);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to add student.");
      }
    });
  };

  // Submit Exclude / Remove Student
  const handleExcludeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!excludeTarget || !sheetData) return;
    if (!excludeRemark.trim()) {
      alert("A remark is required.");
      return;
    }

    startTransition(async () => {
      try {
        if (excludeType === "TODAY") {
          const res = await fetch("/api/admin/attendance/sheet/override", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sessionId: sheetData.session.id,
              identityId: excludeTarget.identityId,
              type: "EXCLUDE",
              remark: excludeRemark.trim(),
            }),
          });
          const json = await res.json();
          if (json.error) throw new Error(json.error);
        } else {
          // Remove from class roster
          const res = await fetch(
            `/api/admin/attendance/classes/${sheetData.session.courseId}/students`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "remove",
                identityId: excludeTarget.identityId,
                removedRemark: excludeRemark.trim(),
                endEnrollmentOnRemove: endEnrollment,
              }),
            },
          );
          const json = await res.json();
          if (json.error) throw new Error(json.error);
        }

        setExcludeTarget(null);
        setExcludeRemark("");
        setSuccessMsg("Student removed / excluded successfully.");
        setTimeout(() => setSuccessMsg(null), 3000);
        loadSheet(selectedCourseId, selectedDate);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to remove student.");
      }
    });
  };

  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  return (
    <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "1.5rem" }} className="print:p-0">
      {/* =========================================================================
          TOP HEADER: Brand + Title + Editable Date/Time Chip
          Matches: "Sunrise Public School / Student Attendance Record [ Date: 20 Nov 2026 ✎ ]"
          ========================================================================= */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
          marginBottom: "1.5rem",
          paddingBottom: "1rem",
          borderBottom: "1px solid #e2e8f0",
        }}
        className="print:border-b-2 print:border-black"
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          {/* Logo Icon */}
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "10px",
              backgroundColor: "#0b192c",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontSize: "1.5rem",
              fontWeight: "bold",
            }}
          >
            🎓
          </div>
          <div>
            <div style={{ fontSize: "1.35rem", fontWeight: "800", color: "#0b192c", lineHeight: "1.2" }}>
              SmartNum
            </div>
            <div style={{ fontSize: "0.95rem", color: "#475569", fontWeight: "500" }}>
              Student Attendance Record
            </div>
          </div>
        </div>

        {/* Date / Time Editable Chip */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            backgroundColor: "#f1f5f9",
            border: "1px solid #cbd5e1",
            borderRadius: "12px",
            padding: "0.4rem 0.85rem",
            fontSize: "0.9rem",
            fontWeight: "600",
            color: "#1e293b",
          }}
          className="print:border-none print:bg-transparent"
        >
          <span>📅 Date:</span>
          <input
            type="datetime-local"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{
              border: "none",
              backgroundColor: "transparent",
              fontWeight: "600",
              color: "#0f172a",
              outline: "none",
              cursor: "pointer",
            }}
          />
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div
          style={{
            padding: "0.75rem 1rem",
            marginBottom: "1rem",
            borderRadius: "8px",
            backgroundColor: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            fontSize: "0.9rem",
          }}
        >
          ⚠️ {error}
        </div>
      )}
      {successMsg && (
        <div
          style={{
            padding: "0.75rem 1rem",
            marginBottom: "1rem",
            borderRadius: "8px",
            backgroundColor: "#f0fdf4",
            border: "1px solid #bbf7d0",
            color: "#15803d",
            fontSize: "0.9rem",
          }}
        >
          ✔ {successMsg}
        </div>
      )}

      {/* =========================================================================
          CONTROL BAR: Class dropdown, QR button, Swipe mode, Mark all present, Add, Finish, Export
          ========================================================================= */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
          marginBottom: "1.25rem",
        }}
        className="print:hidden"
      >
        {/* Class Selection Dropdown */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <label style={{ fontSize: "0.9rem", fontWeight: "600", color: "#334155" }}>
            Class:
          </label>
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            style={{
              padding: "0.55rem 1rem",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              backgroundColor: "#ffffff",
              fontSize: "0.95rem",
              fontWeight: "600",
              color: "#0b192c",
              cursor: "pointer",
              minWidth: "260px",
            }}
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                Class {c.targetClass || "10"} · {c.title}
              </option>
            ))}
          </select>

          {/* Link to manage class roster */}
          {selectedCourseId && (
            <Link
              href={`/admin/attendance/classes/${selectedCourseId}/students`}
              style={{
                fontSize: "0.85rem",
                color: "#1d4ed8",
                textDecoration: "underline",
                marginLeft: "0.25rem",
              }}
            >
              Class Roster ↗
            </Link>
          )}

          {(loading || isPending) && (
            <DbLoader
              inline
              size="sm"
              label={isPending ? "Saving..." : "Loading..."}
            />
          )}
        </div>

        {/* Action Buttons */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          {/* Show QR */}
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            style={{
              padding: "0.5rem 0.9rem",
              borderRadius: "8px",
              backgroundColor: "#0b192c",
              color: "#ffffff",
              fontWeight: "600",
              fontSize: "0.88rem",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
            }}
          >
            <span>📱</span> Show QR
          </button>

          {/* Swipe mode */}
          <button
            type="button"
            onClick={() => setShowSwipeMode(true)}
            disabled={!sheetData || sheetData.students.length === 0}
            style={{
              padding: "0.5rem 0.9rem",
              borderRadius: "8px",
              backgroundColor: "#1d4ed8",
              color: "#ffffff",
              fontWeight: "600",
              fontSize: "0.88rem",
              border: "none",
              cursor: !sheetData || sheetData.students.length === 0 ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
            }}
          >
            <span>👆</span> Swipe mode
          </button>

          {/* Mark all present */}
          <button
            type="button"
            onClick={handleMarkAllPresent}
            disabled={isPending || !sheetData}
            style={{
              padding: "0.5rem 0.9rem",
              borderRadius: "8px",
              backgroundColor: "#16a34a",
              color: "#ffffff",
              fontWeight: "600",
              fontSize: "0.88rem",
              border: "none",
              cursor: "pointer",
            }}
          >
            ✔ Mark all present
          </button>

          {/* + Add student */}
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            style={{
              padding: "0.5rem 0.9rem",
              borderRadius: "8px",
              backgroundColor: "#f1f5f9",
              color: "#0f172a",
              fontWeight: "600",
              fontSize: "0.88rem",
              border: "1px solid #cbd5e1",
              cursor: "pointer",
            }}
          >
            + Add student
          </button>

          {/* Finish session */}
          <button
            type="button"
            onClick={handleFinishSession}
            disabled={isPending || !sheetData || sheetData.session.status === "FINISHED"}
            style={{
              padding: "0.5rem 0.9rem",
              borderRadius: "8px",
              backgroundColor: sheetData?.session.status === "FINISHED" ? "#94a3b8" : "#f97316",
              color: "#ffffff",
              fontWeight: "600",
              fontSize: "0.88rem",
              border: "none",
              cursor: sheetData?.session.status === "FINISHED" ? "not-allowed" : "pointer",
            }}
          >
            {sheetData?.session.status === "FINISHED" ? "✓ Finished" : "Finish"}
          </button>

          {/* Export Dropdown / Buttons */}
          <div style={{ display: "flex", gap: "0.25rem" }}>
            <button
              type="button"
              onClick={() => handleExport("xlsx")}
              title="Download Excel file"
              style={{
                padding: "0.5rem 0.75rem",
                borderRadius: "8px",
                backgroundColor: "#ffffff",
                border: "1px solid #cbd5e1",
                color: "#1e293b",
                fontWeight: "600",
                fontSize: "0.85rem",
                cursor: "pointer",
              }}
            >
              📥 Excel
            </button>
            <button
              type="button"
              onClick={() => handleExport("csv")}
              title="Download CSV file"
              style={{
                padding: "0.5rem 0.75rem",
                borderRadius: "8px",
                backgroundColor: "#ffffff",
                border: "1px solid #cbd5e1",
                color: "#1e293b",
                fontWeight: "600",
                fontSize: "0.85rem",
                cursor: "pointer",
              }}
            >
              CSV
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          SUMMARY COUNTS BAR
          ========================================================================= */}
      {sheetData && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
            gap: "0.75rem",
            marginBottom: "1rem",
            padding: "0.75rem 1rem",
            backgroundColor: "#f8fafc",
            borderRadius: "10px",
            border: "1px solid #e2e8f0",
          }}
          className="print:border-none print:p-0"
        >
          <div>
            <span style={{ fontSize: "0.75rem", color: "#64748b", textTransform: "uppercase" }}>
              Total Students
            </span>
            <div style={{ fontSize: "1.25rem", fontWeight: "700", color: "#0f172a" }}>
              {sheetData.counts.total}
            </div>
          </div>
          <div>
            <span style={{ fontSize: "0.75rem", color: "#16a34a", textTransform: "uppercase" }}>
              Present
            </span>
            <div style={{ fontSize: "1.25rem", fontWeight: "700", color: "#16a34a" }}>
              {sheetData.counts.present}
            </div>
          </div>
          <div>
            <span style={{ fontSize: "0.75rem", color: "#dc2626", textTransform: "uppercase" }}>
              Absent
            </span>
            <div style={{ fontSize: "1.25rem", fontWeight: "700", color: "#dc2626" }}>
              {sheetData.counts.absent}
            </div>
          </div>
          <div>
            <span style={{ fontSize: "0.75rem", color: "#64748b", textTransform: "uppercase" }}>
              Not Marked
            </span>
            <div style={{ fontSize: "1.25rem", fontWeight: "700", color: "#64748b" }}>
              {sheetData.counts.notMarked}
            </div>
          </div>
          <div>
            <span style={{ fontSize: "0.75rem", color: "#2563eb", textTransform: "uppercase" }}>
              Attendance %
            </span>
            <div style={{ fontSize: "1.25rem", fontWeight: "700", color: "#2563eb" }}>
              {sheetData.counts.attendancePct}%
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          ATTENDANCE ROSTER TABLE (Matches the reference image exactly)
          ========================================================================= */}
      <div
        style={{
          border: "1px solid #0b192c",
          borderRadius: "8px",
          overflow: "hidden",
          backgroundColor: "#ffffff",
          boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
        }}
        className="print:shadow-none"
      >
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ backgroundColor: "#0b192c", color: "#ffffff", fontSize: "0.85rem" }}>
                <th style={{ padding: "0.75rem 0.85rem", width: "55px", textAlign: "center" }}>
                  Sr. No.
                </th>
                <th style={{ padding: "0.75rem 0.85rem" }}>Student Name</th>
                <th style={{ padding: "0.75rem 0.85rem", width: "120px" }}>Student ID</th>
                <th style={{ padding: "0.75rem 0.85rem" }}>Email</th>
                <th style={{ padding: "0.75rem 0.85rem", width: "80px", textAlign: "center" }}>
                  Class
                </th>
                <th style={{ padding: "0.75rem 0.85rem", width: "140px" }}>Batch</th>
                <th style={{ padding: "0.75rem 0.85rem", width: "135px", textAlign: "center" }}>
                  Status
                </th>
                <th
                  style={{ padding: "0.75rem 0.85rem", width: "70px", textAlign: "center" }}
                  className="print:hidden"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ padding: "1.5rem", textAlign: "center" }}>
                    <DbLoader size="sm" label="Loading attendance sheet..." />
                  </td>
                </tr>
              ) : !sheetData || sheetData.students.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: "2.5rem", textAlign: "center", color: "#64748b" }}>
                    No students found in this class roster.
                    <br />
                    <button
                      type="button"
                      onClick={() => setShowAddModal(true)}
                      style={{
                        marginTop: "0.75rem",
                        padding: "0.45rem 0.9rem",
                        borderRadius: "6px",
                        backgroundColor: "#0b192c",
                        color: "#ffffff",
                        fontSize: "0.85rem",
                        border: "none",
                        cursor: "pointer",
                      }}
                    >
                      + Add student to class
                    </button>
                  </td>
                </tr>
              ) : (
                sheetData.students.map((student) => {
                  const isPresent = student.status === "PRESENT";
                  const isAbsent = student.status === "ABSENT";
                  const isNotMarked = student.status === null;

                  return (
                    <tr
                      key={student.identityId}
                      style={{
                        borderBottom: "1px solid #e2e8f0",
                        fontSize: "0.9rem",
                        color: "#1e293b",
                        backgroundColor: student.isTodayOverride ? "#fefce8" : "#ffffff",
                      }}
                    >
                      {/* Sr. No. */}
                      <td style={{ padding: "0.65rem 0.85rem", textAlign: "center", fontWeight: "600" }}>
                        {student.srNo}
                      </td>

                      {/* Student Name */}
                      <td style={{ padding: "0.65rem 0.85rem", fontWeight: "600" }}>
                        {student.name}
                        {student.isTodayOverride && (
                          <span
                            style={{
                              marginLeft: "0.4rem",
                              fontSize: "0.7rem",
                              backgroundColor: "#fef08a",
                              color: "#854d0e",
                              padding: "0.15rem 0.4rem",
                              borderRadius: "4px",
                              fontWeight: "700",
                            }}
                          >
                            TODAY
                          </span>
                        )}
                      </td>

                      {/* Student ID (e.g. SNX26-0001) */}
                      <td style={{ padding: "0.65rem 0.85rem", fontFamily: "monospace", color: "#334155" }}>
                        {student.studentCode}
                      </td>

                      {/* Email + Unsigned Indicator */}
                      <td style={{ padding: "0.65rem 0.85rem", color: "#334155" }}>
                        <span>{student.email}</span>
                        {!student.isRegisteredUser && (
                          <span
                            title="Not signed up / verified yet (can still be marked)"
                            style={{
                              marginLeft: "0.4rem",
                              fontSize: "0.75rem",
                              color: "#f59e0b",
                              cursor: "help",
                            }}
                          >
                            ⏳ Not signed up
                          </span>
                        )}
                      </td>

                      {/* Class */}
                      <td style={{ padding: "0.65rem 0.85rem", textAlign: "center" }}>
                        {student.targetClass}
                      </td>

                      {/* Batch */}
                      <td
                        style={{
                          padding: "0.65rem 0.85rem",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          maxWidth: "140px",
                        }}
                      >
                        {student.batchName}
                      </td>

                      {/* Status Chip (Click to cycle Not marked -> Present -> Absent) */}
                      <td style={{ padding: "0.65rem 0.85rem", textAlign: "center" }}>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(student)}
                          title="Click to cycle status: Not marked → Present → Absent"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.35rem",
                            padding: "0.35rem 0.75rem",
                            borderRadius: "14px",
                            fontSize: "0.82rem",
                            fontWeight: "700",
                            border: "none",
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                            backgroundColor: isPresent
                              ? "#dcfce7"
                              : isAbsent
                              ? "#fee2e2"
                              : "#f1f5f9",
                            color: isPresent
                              ? "#15803d"
                              : isAbsent
                              ? "#b91c1c"
                              : "#64748b",
                          }}
                        >
                          {isPresent && <span>✔ Present</span>}
                          {isAbsent && <span>✖ Absent</span>}
                          {isNotMarked && <span>○ Not marked</span>}
                        </button>
                        {student.method && (
                          <div
                            style={{
                              fontSize: "0.68rem",
                              color: "#94a3b8",
                              marginTop: "0.15rem",
                              textTransform: "uppercase",
                            }}
                          >
                            via {student.method}
                          </div>
                        )}
                      </td>

                      {/* Remove / Options (with required remark) */}
                      <td style={{ padding: "0.65rem 0.85rem", textAlign: "center" }} className="print:hidden">
                        <button
                          type="button"
                          onClick={() => {
                            setExcludeTarget(student);
                            setExcludeType("TODAY");
                            setExcludeRemark("");
                          }}
                          title="Remove student or exclude for today (with remark)"
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "#94a3b8",
                            fontSize: "1.1rem",
                            cursor: "pointer",
                            padding: "0.2rem 0.4rem",
                            borderRadius: "4px",
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = "#dc2626")}
                          onMouseLeave={(e) => (e.currentTarget.style.color = "#94a3b8")}
                        >
                          ⋯
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer Notes */}
      <div
        style={{
          marginTop: "0.75rem",
          fontSize: "0.8rem",
          color: "#64748b",
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "0.5rem",
        }}
        className="print:hidden"
      >
        <div>
          ⏳ = Not signed up yet (still can be marked by teacher). Tap status chip to cycle Present / Absent / Not marked.
        </div>
        <div>
          Server time enforced · All changes recorded in audit log.
        </div>
      </div>

      {/* =========================================================================
          SWIPE MODE (Full-screen Mobile & Touch Card View)
          ========================================================================= */}
      {showSwipeMode && sheetData && (
        <AttendanceSwipeView
          sheetData={sheetData}
          onClose={() => setShowSwipeMode(false)}
          onSaved={(refreshed) => {
            setSheetData(refreshed);
            setSuccessMsg("Attendance updated via Swipe Mode!");
            setTimeout(() => setSuccessMsg(null), 3000);
          }}
        />
      )}

      {/* =========================================================================
          QR DISPLAY MODAL (For classroom display / TV / projector)
          ========================================================================= */}
      {showQrModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(11, 25, 44, 0.85)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
        >
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "16px",
              padding: "2rem",
              maxWidth: "460px",
              width: "100%",
              textAlign: "center",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <div style={{ textAlign: "left" }}>
                <h3 style={{ margin: 0, fontSize: "1.25rem", color: "#0b192c", fontWeight: "800" }}>
                  Scan to Mark Attendance
                </h3>
                <p style={{ margin: "0.2rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                  Class {selectedCourse?.targetClass || "10"} · {selectedCourse?.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  fontSize: "1.5rem",
                  cursor: "pointer",
                  color: "#64748b",
                }}
              >
                ×
              </button>
            </div>

            {/* QR Image Box */}
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                margin: "1.5rem 0",
                minHeight: "300px",
              }}
            >
              {qrLoading && !qrCodeUrl ? (
                <div style={{ color: "#64748b" }}>Generating secure QR code...</div>
              ) : qrCodeUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrCodeUrl}
                  alt="Attendance QR Code"
                  style={{
                    width: "280px",
                    height: "280px",
                    borderRadius: "12px",
                    border: "2px solid #e2e8f0",
                  }}
                />
              ) : null}
            </div>

            {/* 6-Digit Backup Code */}
            <div
              style={{
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "0.85rem",
                marginBottom: "1rem",
              }}
            >
              <div style={{ fontSize: "0.75rem", textTransform: "uppercase", color: "#64748b", fontWeight: "600" }}>
                Camera not working? Enter 6-digit code:
              </div>
              <div
                style={{
                  fontSize: "2rem",
                  fontWeight: "900",
                  letterSpacing: "0.3em",
                  color: "#0b192c",
                  fontFamily: "monospace",
                  marginTop: "0.25rem",
                }}
              >
                {qrSixDigitCode || "------"}
              </div>
            </div>

            {/* Refresh Countdown */}
            <div style={{ fontSize: "0.85rem", color: "#64748b", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}>
              <span>🔄 Code refreshes in:</span>
              <span style={{ fontWeight: "700", color: "#f97316" }}>{qrSecondsLeft}s</span>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          + ADD STUDENT MODAL ("Today only" vs "Add to class")
          ========================================================================= */}
      {showAddModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
        >
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "12px",
              padding: "1.5rem",
              maxWidth: "440px",
              width: "100%",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h3 style={{ margin: 0, fontSize: "1.15rem", color: "#0b192c" }}>Add Student</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                style={{ background: "transparent", border: "none", fontSize: "1.3rem", cursor: "pointer" }}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAddStudentSubmit}>
              {/* Mode Selection */}
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", marginBottom: "0.35rem" }}>
                  Add Scope:
                </label>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    type="button"
                    onClick={() => setAddMode("CLASS")}
                    style={{
                      flex: 1,
                      padding: "0.45rem",
                      borderRadius: "6px",
                      border: "1px solid",
                      borderColor: addMode === "CLASS" ? "#0b192c" : "#cbd5e1",
                      backgroundColor: addMode === "CLASS" ? "#0b192c" : "#ffffff",
                      color: addMode === "CLASS" ? "#ffffff" : "#1e293b",
                      fontWeight: "600",
                      fontSize: "0.85rem",
                      cursor: "pointer",
                    }}
                  >
                    Add to Class Roster
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddMode("TODAY")}
                    style={{
                      flex: 1,
                      padding: "0.45rem",
                      borderRadius: "6px",
                      border: "1px solid",
                      borderColor: addMode === "TODAY" ? "#0b192c" : "#cbd5e1",
                      backgroundColor: addMode === "TODAY" ? "#0b192c" : "#ffffff",
                      color: addMode === "TODAY" ? "#ffffff" : "#1e293b",
                      fontWeight: "600",
                      fontSize: "0.85rem",
                      cursor: "pointer",
                    }}
                  >
                    Today Only (Guest)
                  </button>
                </div>
              </div>

              {/* Name */}
              <div style={{ marginBottom: "0.85rem" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", marginBottom: "0.25rem" }}>
                  Student Name *
                </label>
                <input
                  type="text"
                  required
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  style={{
                    width: "100%",
                    padding: "0.5rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.9rem",
                  }}
                />
              </div>

              {/* Email */}
              <div style={{ marginBottom: "0.85rem" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", marginBottom: "0.25rem" }}>
                  Student Email * (auto lower-cased)
                </label>
                <input
                  type="email"
                  required
                  value={addEmail}
                  onChange={(e) => setAddEmail(e.target.value)}
                  placeholder="e.g. rahul@example.com"
                  style={{
                    width: "100%",
                    padding: "0.5rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.9rem",
                  }}
                />
              </div>

              {/* Remark */}
              <div style={{ marginBottom: "1.25rem" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", marginBottom: "0.25rem" }}>
                  Remark / Reason
                </label>
                <input
                  type="text"
                  value={addRemark}
                  onChange={(e) => setAddRemark(e.target.value)}
                  placeholder="e.g. Transferred from Batch B"
                  style={{
                    width: "100%",
                    padding: "0.5rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.9rem",
                  }}
                />
              </div>

              {/* Buttons */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "6px",
                    border: "none",
                    backgroundColor: "#0b192c",
                    color: "#ffffff",
                    fontWeight: "600",
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  {isPending ? "Adding..." : "Confirm & Add"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          REMOVE / EXCLUDE STUDENT MODAL (Requires Remark)
          ========================================================================= */}
      {excludeTarget && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
        >
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "12px",
              padding: "1.5rem",
              maxWidth: "440px",
              width: "100%",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h3 style={{ margin: 0, fontSize: "1.15rem", color: "#b91c1c" }}>
                Remove / Exclude Student
              </h3>
              <button
                type="button"
                onClick={() => setExcludeTarget(null)}
                style={{ background: "transparent", border: "none", fontSize: "1.3rem", cursor: "pointer" }}
              >
                ×
              </button>
            </div>

            <p style={{ fontSize: "0.9rem", color: "#334155", margin: "0 0 1rem" }}>
              Student: <strong>{excludeTarget.name}</strong> ({excludeTarget.studentCode})
            </p>

            <form onSubmit={handleExcludeSubmit}>
              {/* Action Type */}
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", marginBottom: "0.35rem" }}>
                  Action:
                </label>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    type="button"
                    onClick={() => setExcludeType("TODAY")}
                    style={{
                      flex: 1,
                      padding: "0.45rem",
                      borderRadius: "6px",
                      border: "1px solid",
                      borderColor: excludeType === "TODAY" ? "#b91c1c" : "#cbd5e1",
                      backgroundColor: excludeType === "TODAY" ? "#fef2f2" : "#ffffff",
                      color: excludeType === "TODAY" ? "#b91c1c" : "#1e293b",
                      fontWeight: "600",
                      fontSize: "0.85rem",
                      cursor: "pointer",
                    }}
                  >
                    Exclude for Today Only
                  </button>
                  <button
                    type="button"
                    onClick={() => setExcludeType("CLASS")}
                    style={{
                      flex: 1,
                      padding: "0.45rem",
                      borderRadius: "6px",
                      border: "1px solid",
                      borderColor: excludeType === "CLASS" ? "#b91c1c" : "#cbd5e1",
                      backgroundColor: excludeType === "CLASS" ? "#b91c1c" : "#ffffff",
                      color: excludeType === "CLASS" ? "#ffffff" : "#1e293b",
                      fontWeight: "600",
                      fontSize: "0.85rem",
                      cursor: "pointer",
                    }}
                  >
                    Remove from Class
                  </button>
                </div>
              </div>

              {/* End course access checkbox (if removing from class) */}
              {excludeType === "CLASS" && (
                <div style={{ marginBottom: "1rem" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem", color: "#334155" }}>
                    <input
                      type="checkbox"
                      checked={endEnrollment}
                      onChange={(e) => setEndEnrollment(e.target.checked)}
                    />
                    Also revoke course access (Enrollment status: EXPIRED)
                  </label>
                </div>
              )}

              {/* Required Remark */}
              <div style={{ marginBottom: "1.25rem" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", marginBottom: "0.25rem" }}>
                  Reason / Remark * (required for audit log)
                </label>
                <input
                  type="text"
                  required
                  value={excludeRemark}
                  onChange={(e) => setExcludeRemark(e.target.value)}
                  placeholder="e.g. Attending school event / Dropped out"
                  style={{
                    width: "100%",
                    padding: "0.5rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.9rem",
                  }}
                />
              </div>

              {/* Buttons */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  onClick={() => setExcludeTarget(null)}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "6px",
                    border: "none",
                    backgroundColor: "#b91c1c",
                    color: "#ffffff",
                    fontWeight: "600",
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  {isPending ? "Processing..." : "Confirm Removal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
