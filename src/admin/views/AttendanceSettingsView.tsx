"use client";

import { useEffect, useState, useTransition } from "react";
import { AttendanceSubNav } from "@/admin/components/attendance/AttendanceSubNav";

interface SettingsPayload {
  attendanceEnabled: boolean;
  qrRefreshSec: number;
  qrGraceSec: number;
  lateAfterMin: number | null;
  lateCountsAsPresent: boolean;
  excludeApprovedLeaveFromTotal: boolean;
  instructorEditWindowHours: number;
  scanRateLimitPerMin: number;
  autoCloseAfterMin: number;
  instructorCanApproveLeave: boolean;
  requirePin: boolean;
  oneDevicePerSession: boolean;
  requireGeolocation: boolean;
}

export function AttendanceSettingsView() {
  const [settings, setSettings] = useState<SettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/admin/attendance/settings")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setSettings(json.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load settings."))
      .finally(() => setLoading(false));
  }, []);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/attendance/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(settings),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to save settings.");
        setSettings(json.data);
        setMessage("Attendance settings saved and audit-logged.");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save settings.");
      }
    });
  }

  return (
    <div style={{ padding: "1.5rem", maxWidth: "960px", margin: "0 auto" }}>
      <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#0f172a", margin: "0 0 1rem" }}>
        Attendance Settings
      </h1>
      <AttendanceSubNav />

      {error && <div style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "0.75rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem" }}>{error}</div>}
      {message && <div style={{ backgroundColor: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", padding: "0.75rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem" }}>{message}</div>}

      {loading || !settings ? (
        <div style={{ color: "#64748b" }}>Loading settings...</div>
      ) : (
        <form onSubmit={handleSave} style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.75rem", padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontWeight: 600 }}>
            <input type="checkbox" checked={settings.attendanceEnabled} onChange={(e) => setSettings({ ...settings, attendanceEnabled: e.target.checked })} />
            Enable Student Attendance Portal (`ATTENDANCE_ENABLED`)
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600 }}>QR Refresh Interval (10–120 sec)</label>
              <input type="number" min={10} max={120} value={settings.qrRefreshSec} onChange={(e) => setSettings({ ...settings, qrRefreshSec: Number(e.target.value) })} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600 }}>QR Grace Overlap (0–30 sec)</label>
              <input type="number" min={0} max={30} value={settings.qrGraceSec} onChange={(e) => setSettings({ ...settings, qrGraceSec: Number(e.target.value) })} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600 }}>Auto-Close Delay After End (min)</label>
              <input type="number" min={5} max={240} value={settings.autoCloseAfterMin} onChange={(e) => setSettings({ ...settings, autoCloseAfterMin: Number(e.target.value) })} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600 }}>Instructor Edit Window (hours)</label>
              <input type="number" min={1} max={720} value={settings.instructorEditWindowHours} onChange={(e) => setSettings({ ...settings, instructorEditWindowHours: Number(e.target.value) })} style={{ width: "100%", padding: "0.5rem", borderRadius: "0.4rem", border: "1px solid #cbd5e1" }} />
            </div>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <input type="checkbox" checked={settings.excludeApprovedLeaveFromTotal} onChange={(e) => setSettings({ ...settings, excludeApprovedLeaveFromTotal: e.target.checked })} />
            Exclude approved leave from attendance denominator (Recommended)
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <input type="checkbox" checked={settings.lateCountsAsPresent} onChange={(e) => setSettings({ ...settings, lateCountsAsPresent: e.target.checked })} />
            Count Late as Present in attendance percentage
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <input type="checkbox" checked={settings.instructorCanApproveLeave} onChange={(e) => setSettings({ ...settings, instructorCanApproveLeave: e.target.checked })} />
            Allow Instructors to approve/reject leave for their own courses
          </label>

          <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: "0.75rem" }}>
            <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: "0.5rem" }}>Optional Anti-Sharing Safeguards (Off by Default)</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <input type="checkbox" checked={settings.requirePin} onChange={(e) => setSettings({ ...settings, requirePin: e.target.checked })} />
                Require on-screen 4-digit classroom PIN
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <input type="checkbox" checked={settings.oneDevicePerSession} onChange={(e) => setSettings({ ...settings, oneDevicePerSession: e.target.checked })} />
                Restrict to one device per student per session
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <input type="checkbox" checked={settings.requireGeolocation} onChange={(e) => setSettings({ ...settings, requireGeolocation: e.target.checked })} />
                Require geolocation proximity check (pass/fail only)
              </label>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="submit" disabled={isPending} style={{ backgroundColor: "#2563eb", color: "#fff", border: "none", padding: "0.65rem 1.25rem", borderRadius: "0.5rem", fontWeight: 600, cursor: "pointer" }}>
              {isPending ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
