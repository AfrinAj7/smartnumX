"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";

interface QrPayload {
  qrUrl: string;
  code: string;
  expiresAt: string;
  refreshSec: number;
  sessionTitle?: string;
  courseTitle?: string;
  startsAt?: string | null;
  endsAt?: string | null;
  attendanceStatus?: string;
}

export function AttendanceQrDisplayView({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [payload, setPayload] = useState<QrPayload | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [reconnecting, setReconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const fetchingRef = useRef(false);

  const renderQrImage = useCallback(async (url: string) => {
    try {
      const dataUrl = await QRCode.toDataURL(url, {
        width: 340,
        margin: 2,
        color: {
          dark: "#0f172a",
          light: "#ffffff",
        },
        errorCorrectionLevel: "M",
      });
      setQrDataUrl(dataUrl);
    } catch {
      // ignore render glitch
    }
  }, []);

  const fetchToken = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const res = await fetch(`/api/admin/attendance/sessions/${sessionId}/qr`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Unable to fetch QR token.");
      }
      const next: QrPayload = json.data;
      setPayload((prev) => ({ ...prev, ...next }));
      setReconnecting(false);
      setError(null);
      await renderQrImage(next.qrUrl);
    } catch (err) {
      setReconnecting(true);
      if (err instanceof Error && err.message.includes("not open")) {
        setError(err.message);
        setReconnecting(false);
      }
    } finally {
      fetchingRef.current = false;
    }
  }, [sessionId, renderQrImage]);

  useEffect(() => {
    fetchToken();
  }, [fetchToken]);

  // Countdown tick + auto-refresh 2.5s before expiry (or every 2s when reconnecting)
  useEffect(() => {
    const timer = setInterval(() => {
      if (reconnecting) {
        fetchToken();
        return;
      }
      if (!payload?.expiresAt) return;

      const msLeft = new Date(payload.expiresAt).getTime() - Date.now();
      const sec = Math.max(0, Math.ceil(msLeft / 1000));
      setSecondsLeft(sec);

      if (msLeft <= 2500) {
        fetchToken();
      }
    }, 500);

    return () => clearInterval(timer);
  }, [payload?.expiresAt, reconnecting, fetchToken]);

  function handleForceRefresh() {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/attendance/sessions/${sessionId}/qr/refresh`, {
          method: "POST",
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Refresh failed.");
        setPayload((prev) => ({ ...prev, ...json.data }));
        setReconnecting(false);
        await renderQrImage(json.data.qrUrl);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to refresh QR.");
      }
    });
  }

  function handleCloseSession() {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/attendance/sessions/${sessionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "close" }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to close session.");
        router.push(`/admin/attendance/sessions/${sessionId}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to close session.");
      }
    });
  }

  const refreshSec = payload?.refreshSec || 30;
  const progress = Math.min(1, Math.max(0, secondsLeft / refreshSec));
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#0f172a",
        color: "#ffffff",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "1.5rem",
      }}
    >
      <div style={{ width: "100%", maxWidth: "680px", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "0.75rem" }}>
        <Link
          href={`/admin/attendance/sessions/${sessionId}`}
          style={{ color: "#93c5fd", textDecoration: "none", fontWeight: 600, fontSize: "0.95rem" }}
        >
          ← Back to Live Roster
        </Link>

        <div style={{ display: "flex", gap: "0.6rem" }}>
          <button
            type="button"
            disabled={isPending}
            onClick={handleForceRefresh}
            style={{
              backgroundColor: "#1e293b",
              color: "#ffffff",
              border: "1px solid #334155",
              padding: "0.5rem 0.9rem",
              borderRadius: "0.5rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            ↻ Regenerate QR
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={handleCloseSession}
            style={{
              backgroundColor: "#ea580c",
              color: "#ffffff",
              border: "none",
              padding: "0.5rem 1rem",
              borderRadius: "0.5rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            ⏹ Close Attendance
          </button>
        </div>
      </div>

      {reconnecting && (
        <div style={{ backgroundColor: "#fef3c7", color: "#92400e", padding: "0.65rem 1.25rem", borderRadius: "0.5rem", fontWeight: 700, marginBottom: "1rem" }}>
          ⚠ Network interrupted — Reconnecting...
        </div>
      )}

      {error && (
        <div style={{ backgroundColor: "#fee2e2", color: "#b91c1c", padding: "0.85rem 1.25rem", borderRadius: "0.5rem", fontWeight: 600, marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      <div
        style={{
          backgroundColor: "#ffffff",
          color: "#0f172a",
          borderRadius: "1.25rem",
          padding: "2rem",
          width: "100%",
          maxWidth: "520px",
          textAlign: "center",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
        }}
      >
        <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "#2563eb", textTransform: "uppercase", letterSpacing: "0.06em" }}>
          {payload?.courseTitle || "SmartNum Classroom"}
        </div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 800, margin: "0.35rem 0 0.25rem" }}>
          {payload?.sessionTitle || "Loading Session..."}
        </h1>
        {payload?.startsAt && payload?.endsAt && (
          <p style={{ color: "#64748b", margin: "0 0 1.25rem", fontSize: "0.9rem" }}>
            {new Date(payload.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – {new Date(payload.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </p>
        )}

        <div style={{ display: "flex", justifyContent: "center", marginBottom: "1.25rem" }}>
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt="Dynamic Attendance QR Code"
              width={300}
              height={300}
              style={{ borderRadius: "0.75rem", border: "2px solid #e2e8f0" }}
            />
          ) : (
            <div style={{ width: 300, height: 300, display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#f8fafc", borderRadius: "0.75rem", color: "#64748b" }}>
              Generating QR...
            </div>
          )}
        </div>

        {/* Countdown Ring + 6-Digit Fallback Code */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "1.5rem", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <svg width="64" height="64" viewBox="0 0 64 64">
              <circle cx="32" cy="32" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="6" />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke={secondsLeft <= 5 ? "#ea580c" : "#2563eb"}
                strokeWidth="6"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                transform="rotate(-90 32 32)"
                style={{ transition: "stroke-dashoffset 0.4s linear" }}
              />
              <text x="32" y="37" textAnchor="middle" fontSize="15" fontWeight="700" fill="#0f172a">
                {secondsLeft}s
              </text>
            </svg>
            <div style={{ textAlign: "left", fontSize: "0.8rem", color: "#64748b" }}>
              Auto-rotates<br />every {refreshSec}s
            </div>
          </div>

          <div style={{ backgroundColor: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: "0.65rem", padding: "0.6rem 1.1rem" }}>
            <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>6-Digit Fallback Code</div>
            <div style={{ fontSize: "1.75rem", fontWeight: 800, letterSpacing: "0.22em", color: "#0f172a", fontFamily: "monospace" }}>
              {payload?.code || "------"}
            </div>
          </div>
        </div>

        <p style={{ margin: "1.25rem 0 0", fontSize: "0.82rem", color: "#64748b" }}>
          Scan with your SmartNum Student Portal or phone camera.
        </p>
      </div>
    </div>
  );
}
