"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { AttendanceSheetData, SheetStudentRow } from "@/server/attendance/sheet-service";

interface SwipeModeProps {
  sheetData: AttendanceSheetData;
  onClose: () => void;
  onSaved: (refreshedData: AttendanceSheetData) => void;
}

export function AttendanceSwipeView({
  sheetData,
  onClose,
  onSaved,
}: SwipeModeProps) {
  const students = sheetData.students;
  const total = students.length;

  // Staged decisions map (local state until user clicks "Finish" or "Save & Exit")
  const [decisions, setDecisions] = useState<Map<string, "PRESENT" | "ABSENT">>(() => {
    const initial = new Map<string, "PRESENT" | "ABSENT">();
    for (const s of students) {
      if (s.status === "PRESENT" || s.status === "ABSENT") {
        initial.set(s.identityId, s.status);
      }
    }
    return initial;
  });

  // History stack for Undo
  const [history, setHistory] = useState<string[]>([]);

  // Current student index in the deck
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    // Start on first unmarked student if available
    const firstUnmarked = students.findIndex((s) => s.status === null);
    return firstUnmarked !== -1 ? firstUnmarked : 0;
  });

  // Show summary modal when all students are decided
  const [showSummary, setShowSummary] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Touch gesture state for dragging/swiping
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const currentStudent: SheetStudentRow | undefined = students[currentIndex];
  const isFinished = currentIndex >= total;

  // If we reach the end of the list, trigger summary
  useEffect(() => {
    if (isFinished && !showSummary) {
      setShowSummary(true);
    }
  }, [isFinished, showSummary]);

  // Handle Mark action (Right = Present, Left = Absent)
  const handleMark = (status: "PRESENT" | "ABSENT") => {
    if (!currentStudent) return;

    setDecisions((prev) => {
      const next = new Map(prev);
      next.set(currentStudent.identityId, status);
      return next;
    });

    setHistory((prev) => [...prev, currentStudent.identityId]);
    setDragOffset({ x: 0, y: 0 });

    if (currentIndex + 1 >= total) {
      setCurrentIndex(total);
      setShowSummary(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  // Handle Undo
  const handleUndo = () => {
    if (history.length === 0) return;
    const lastIdentityId = history[history.length - 1];

    setDecisions((prev) => {
      const next = new Map(prev);
      next.delete(lastIdentityId);
      return next;
    });

    setHistory((prev) => prev.slice(0, prev.length - 1));

    // Jump back to that student
    const prevIdx = students.findIndex((s) => s.identityId === lastIdentityId);
    if (prevIdx !== -1) {
      setCurrentIndex(prevIdx);
      setShowSummary(false);
    }
    setDragOffset({ x: 0, y: 0 });
  };

  // Touch Drag Listeners
  const handleTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    touchStartRef.current = { x: clientX, y: clientY };
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isDragging || !touchStartRef.current) return;
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    const dx = clientX - touchStartRef.current.x;
    const dy = clientY - touchStartRef.current.y;
    setDragOffset({ x: dx, y: dy * 0.3 }); // dampen vertical motion
  };

  const handleTouchEnd = () => {
    if (!isDragging) return;
    setIsDragging(false);
    const threshold = 80; // px to trigger swipe
    if (dragOffset.x > threshold) {
      handleMark("PRESENT");
    } else if (dragOffset.x < -threshold) {
      handleMark("ABSENT");
    } else {
      setDragOffset({ x: 0, y: 0 });
    }
    touchStartRef.current = null;
  };

  // Save changes to backend
  const handleSave = (finalize = false) => {
    setSaving(true);
    setError(null);

    const marksArray = Array.from(decisions.entries()).map(([identityId, status]) => ({
      identityId,
      status,
      method: "SWIPE" as const,
    }));

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/attendance/sheet/swipe-save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: sheetData.session.id,
            marks: marksArray,
            finalize,
          }),
        });

        const json = await res.json();
        if (json.error) throw new Error(json.error);

        onSaved(json.data);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save swipe attendance.");
      } finally {
        setSaving(false);
      }
    });
  };

  // Summary counts based on current decisions
  let presentCount = 0;
  let absentCount = 0;
  for (const status of decisions.values()) {
    if (status === "PRESENT") presentCount++;
    else if (status === "ABSENT") absentCount++;
  }
  const notMarkedCount = total - (presentCount + absentCount);

  // Rotation and opacity calculations for swipe animation
  const rotation = Math.max(-20, Math.min(20, dragOffset.x * 0.1));
  const isSwipeRight = dragOffset.x > 30;
  const isSwipeLeft = dragOffset.x < -30;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "#0b192c",
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        color: "#ffffff",
        overflow: "hidden",
        userSelect: "none",
      }}
    >
      {/* Top App Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "0.85rem 1rem",
          backgroundColor: "#081220",
          borderBottom: "1px solid #1e293b",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "#94a3b8",
              fontSize: "1.25rem",
              cursor: "pointer",
              padding: "0.2rem 0.5rem",
            }}
          >
            ←
          </button>
          <div>
            <div style={{ fontSize: "0.95rem", fontWeight: "700" }}>
              Class {sheetData.session.targetClass} · Swipe Mode
            </div>
            <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>
              {sheetData.session.courseTitle}
            </div>
          </div>
        </div>

        {/* Progress indicator */}
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: "0.85rem", fontWeight: "700", color: "#f97316" }}>
            {Math.min(currentIndex + 1, total)} of {total}
          </div>
          <div style={{ fontSize: "0.7rem", color: "#94a3b8" }}>
            {decisions.size} marked
          </div>
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div
          style={{
            padding: "0.6rem 1rem",
            backgroundColor: "#ef4444",
            color: "#ffffff",
            fontSize: "0.85rem",
            textAlign: "center",
          }}
        >
          {error}
        </div>
      )}

      {/* Main Card Arena */}
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1rem",
          position: "relative",
          perspective: "1000px",
        }}
      >
        {currentStudent && !showSummary ? (
          <div
            onMouseDown={handleTouchStart}
            onMouseMove={handleTouchMove}
            onMouseUp={handleTouchEnd}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{
              width: "100%",
              maxWidth: "380px",
              backgroundColor: "#ffffff",
              color: "#0f172a",
              borderRadius: "20px",
              padding: "1.75rem 1.5rem",
              boxShadow: "0 20px 30px rgba(0, 0, 0, 0.4)",
              textAlign: "center",
              cursor: isDragging ? "grabbing" : "grab",
              transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${rotation}deg)`,
              transition: isDragging ? "none" : "transform 0.25s ease",
              position: "relative",
              border: isSwipeRight
                ? "3px solid #16a34a"
                : isSwipeLeft
                ? "3px solid #dc2626"
                : "3px solid transparent",
            }}
          >
            {/* Visual Swipe Indicators */}
            {isSwipeRight && (
              <div
                style={{
                  position: "absolute",
                  top: "1.25rem",
                  left: "1.25rem",
                  border: "2px solid #16a34a",
                  color: "#16a34a",
                  fontWeight: "900",
                  fontSize: "1.1rem",
                  padding: "0.3rem 0.65rem",
                  borderRadius: "8px",
                  transform: "rotate(-12deg)",
                }}
              >
                PRESENT
              </div>
            )}
            {isSwipeLeft && (
              <div
                style={{
                  position: "absolute",
                  top: "1.25rem",
                  right: "1.25rem",
                  border: "2px solid #dc2626",
                  color: "#dc2626",
                  fontWeight: "900",
                  fontSize: "1.1rem",
                  padding: "0.3rem 0.65rem",
                  borderRadius: "8px",
                  transform: "rotate(12deg)",
                }}
              >
                ABSENT
              </div>
            )}

            {/* Avatar / Student Icon */}
            <div
              style={{
                width: "72px",
                height: "72px",
                borderRadius: "50%",
                backgroundColor: "#f1f5f9",
                color: "#0b192c",
                fontSize: "2rem",
                fontWeight: "bold",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 1rem",
              }}
            >
              {currentStudent.name.charAt(0).toUpperCase()}
            </div>

            {/* Student Name */}
            <h2
              style={{
                margin: "0 0 0.35rem",
                fontSize: "1.35rem",
                fontWeight: "800",
                color: "#0f172a",
              }}
            >
              {currentStudent.name}
            </h2>

            {/* Student ID */}
            <div
              style={{
                display: "inline-block",
                padding: "0.2rem 0.6rem",
                backgroundColor: "#e2e8f0",
                borderRadius: "6px",
                fontFamily: "monospace",
                fontWeight: "700",
                fontSize: "0.85rem",
                color: "#334155",
                marginBottom: "0.75rem",
              }}
            >
              {currentStudent.studentCode}
            </div>

            {/* Email */}
            <div style={{ fontSize: "0.85rem", color: "#64748b", marginBottom: "0.5rem" }}>
              {currentStudent.email}
            </div>

            {/* Badges (Not signed up / Today override) */}
            <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              {!currentStudent.isRegisteredUser && (
                <span
                  style={{
                    fontSize: "0.75rem",
                    backgroundColor: "#fef3c7",
                    color: "#92400e",
                    padding: "0.2rem 0.5rem",
                    borderRadius: "4px",
                    fontWeight: "600",
                  }}
                >
                  ⏳ Not signed up
                </span>
              )}
              {currentStudent.isTodayOverride && (
                <span
                  style={{
                    fontSize: "0.75rem",
                    backgroundColor: "#e0f2fe",
                    color: "#0369a1",
                    padding: "0.2rem 0.5rem",
                    borderRadius: "4px",
                    fontWeight: "600",
                  }}
                >
                  Guest Today
                </span>
              )}
            </div>

            {/* Current Staged Status if previously decided */}
            {decisions.has(currentStudent.identityId) && (
              <div
                style={{
                  marginTop: "1rem",
                  fontSize: "0.8rem",
                  color: decisions.get(currentStudent.identityId) === "PRESENT" ? "#16a34a" : "#dc2626",
                  fontWeight: "700",
                }}
              >
                Marked: {decisions.get(currentStudent.identityId)}
              </div>
            )}

            {/* Swipe prompt hint */}
            <div
              style={{
                marginTop: "1.5rem",
                fontSize: "0.75rem",
                color: "#94a3b8",
                display: "flex",
                justifyContent: "space-between",
                padding: "0 0.5rem",
              }}
            >
              <span>👈 Swipe Left = Absent</span>
              <span>Swipe Right = Present 👉</span>
            </div>
          </div>
        ) : (
          /* Deck Finished / Summary Screen */
          <div
            style={{
              width: "100%",
              maxWidth: "400px",
              backgroundColor: "#ffffff",
              color: "#0f172a",
              borderRadius: "20px",
              padding: "2rem 1.5rem",
              textAlign: "center",
              boxShadow: "0 20px 30px rgba(0, 0, 0, 0.4)",
            }}
          >
            <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>🎉</div>
            <h2 style={{ margin: "0 0 0.5rem", fontSize: "1.35rem", fontWeight: "800" }}>
              Attendance Marked!
            </h2>
            <p style={{ margin: "0 0 1.25rem", fontSize: "0.85rem", color: "#64748b" }}>
              Review your summary before saving to the attendance record.
            </p>

            {/* Counts breakdown */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: "0.5rem",
                marginBottom: "1.5rem",
                padding: "0.75rem",
                backgroundColor: "#f8fafc",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
              }}
            >
              <div>
                <div style={{ fontSize: "0.75rem", color: "#16a34a", fontWeight: "600" }}>Present</div>
                <div style={{ fontSize: "1.4rem", fontWeight: "800", color: "#16a34a" }}>
                  {presentCount}
                </div>
              </div>
              <div>
                <div style={{ fontSize: "0.75rem", color: "#dc2626", fontWeight: "600" }}>Absent</div>
                <div style={{ fontSize: "1.4rem", fontWeight: "800", color: "#dc2626" }}>
                  {absentCount}
                </div>
              </div>
              <div>
                <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: "600" }}>Unmarked</div>
                <div style={{ fontSize: "1.4rem", fontWeight: "800", color: "#64748b" }}>
                  {notMarkedCount}
                </div>
              </div>
            </div>

            {/* Save Buttons */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
              <button
                type="button"
                onClick={() => handleSave(true)}
                disabled={saving || isPending}
                style={{
                  width: "100%",
                  padding: "0.75rem",
                  borderRadius: "10px",
                  backgroundColor: "#16a34a",
                  color: "#ffffff",
                  fontWeight: "700",
                  fontSize: "0.95rem",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                {saving ? "Saving..." : "Finish & Finalize Session"}
              </button>

              <button
                type="button"
                onClick={() => handleSave(false)}
                disabled={saving || isPending}
                style={{
                  width: "100%",
                  padding: "0.65rem",
                  borderRadius: "10px",
                  backgroundColor: "#0b192c",
                  color: "#ffffff",
                  fontWeight: "600",
                  fontSize: "0.9rem",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                Save Progress & Exit
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowSummary(false);
                  setCurrentIndex(0);
                }}
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  borderRadius: "10px",
                  backgroundColor: "transparent",
                  color: "#475569",
                  fontWeight: "600",
                  fontSize: "0.85rem",
                  border: "1px solid #cbd5e1",
                  cursor: "pointer",
                }}
              >
                Review from Start
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Bar: Absent, Undo, Summary, Present */}
      {!showSummary && (
        <div
          style={{
            padding: "1rem",
            backgroundColor: "#081220",
            borderTop: "1px solid #1e293b",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            maxWidth: "500px",
            margin: "0 auto",
            width: "100%",
          }}
        >
          {/* Big Absent Button */}
          <button
            type="button"
            onClick={() => handleMark("ABSENT")}
            style={{
              flex: 1,
              padding: "0.85rem 1rem",
              borderRadius: "14px",
              backgroundColor: "#fee2e2",
              color: "#b91c1c",
              border: "2px solid #ef4444",
              fontWeight: "800",
              fontSize: "1rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.4rem",
            }}
          >
            <span>✖</span> Absent
          </button>

          {/* Undo Button */}
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            title="Undo last action"
            style={{
              padding: "0.85rem 1.1rem",
              borderRadius: "14px",
              backgroundColor: "#1e293b",
              color: history.length === 0 ? "#475569" : "#ffffff",
              border: "1px solid #334155",
              fontWeight: "700",
              fontSize: "0.9rem",
              cursor: history.length === 0 ? "not-allowed" : "pointer",
            }}
          >
            ↩ Undo
          </button>

          {/* Summary toggle button */}
          <button
            type="button"
            onClick={() => setShowSummary(true)}
            style={{
              padding: "0.85rem 1rem",
              borderRadius: "14px",
              backgroundColor: "#1e293b",
              color: "#ffffff",
              border: "1px solid #334155",
              fontWeight: "700",
              fontSize: "0.9rem",
              cursor: "pointer",
            }}
          >
            📋
          </button>

          {/* Big Present Button */}
          <button
            type="button"
            onClick={() => handleMark("PRESENT")}
            style={{
              flex: 1,
              padding: "0.85rem 1rem",
              borderRadius: "14px",
              backgroundColor: "#dcfce7",
              color: "#15803d",
              border: "2px solid #22c55e",
              fontWeight: "800",
              fontSize: "1rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.4rem",
            }}
          >
            <span>✔</span> Present
          </button>
        </div>
      )}
    </div>
  );
}
