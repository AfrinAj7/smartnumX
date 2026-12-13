"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export function PhoneQrScanLandingView({ token }: { token: string }) {
  const [status, setStatus] = useState<"submitting" | "success" | "error">("submitting");
  const [message, setMessage] = useState("Verifying your classroom QR...");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("No QR token was found in this link.");
      return;
    }

    fetch("/api/student/attendance/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setStatus("error");
          setMessage(json.error || "Unable to mark attendance.");
          return;
        }
        setStatus("success");
        setMessage(json.data.message || "Attendance marked successfully!");
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error while verifying QR code.");
      });
  }, [token]);

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "1.5rem", backgroundColor: "#f8fafc" }}>
      <div style={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "1rem", padding: "2rem", width: "100%", maxWidth: "420px", textAlign: "center", boxShadow: "0 10px 25px rgba(15, 23, 42, 0.08)" }}>
        <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>
          {status === "submitting" ? "⏳" : status === "success" ? "✅" : "⚠️"}
        </div>
        <h1 style={{ fontSize: "1.35rem", fontWeight: 700, color: "#0f172a", margin: "0 0 0.5rem" }}>
          {status === "submitting"
            ? "Marking Attendance"
            : status === "success"
              ? "Attendance Recorded"
              : "Could Not Mark Attendance"}
        </h1>
        <p style={{ color: status === "error" ? "#b91c1c" : "#475569", fontSize: "0.95rem", margin: "0 0 1.5rem" }}>
          {message}
        </p>
        <Link
          href="/dashboard/attendance"
          style={{ display: "inline-block", backgroundColor: "#2563eb", color: "#fff", padding: "0.65rem 1.25rem", borderRadius: "0.5rem", textDecoration: "none", fontWeight: 600 }}
        >
          Go to Attendance Dashboard →
        </Link>
      </div>
    </div>
  );
}
