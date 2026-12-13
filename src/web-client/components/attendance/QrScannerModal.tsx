"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

interface QrScannerModalProps {
  onDetected: (token: string) => void;
  onClose: () => void;
}

function extractTokenFromScan(decodedText: string): string {
  const trimmed = decodedText.trim();
  try {
    const url = new URL(trimmed);
    const t = url.searchParams.get("t");
    if (t) return t;
  } catch {
    // not a URL; treat as raw token
  }
  return trimmed;
}

export function QrScannerModal({ onDetected, onClose }: QrScannerModalProps) {
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    let active = true;
    const regionId = "smartnum-qr-reader";

    async function startScanner() {
      if (typeof window !== "undefined" && !window.isSecureContext && window.location.hostname !== "localhost") {
        setCameraError("Camera access requires HTTPS. Please use the 6-digit fallback code or your phone's built-in camera app.");
        return;
      }

      try {
        const scanner = new Html5Qrcode(regionId);
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decodedText) => {
            if (!active || handledRef.current) return;
            handledRef.current = true;
            const token = extractTokenFromScan(decodedText);
            scanner
              .stop()
              .catch(() => undefined)
              .finally(() => {
                onDetected(token);
              });
          },
          () => {
            // ignore frame decode misses
          },
        );
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("notallowed")) {
          setCameraError(
            "Camera permission was denied. Allow camera access in your browser settings, or switch to the 6-Digit Code tab.",
          );
        } else {
          setCameraError(
            "No rear camera available or camera could not start. Please use the 6-Digit Code tab.",
          );
        }
      }
    }

    startScanner();

    return () => {
      active = false;
      const sc = scannerRef.current;
      if (sc) {
        sc.stop().catch(() => undefined);
      }
    };
  }, [onDetected]);

  return (
    <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(15,23,42,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem", zIndex: 60 }}>
      <div style={{ backgroundColor: "#ffffff", borderRadius: "1rem", padding: "1.5rem", width: "100%", maxWidth: "420px", textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h3 style={{ margin: 0, fontSize: "1.125rem", fontWeight: 700, color: "#0f172a" }}>
            Scan Classroom QR
          </h3>
          <button
            type="button"
            onClick={onClose}
            style={{ background: "none", border: "none", fontSize: "1.25rem", cursor: "pointer", color: "#64748b" }}
            aria-label="Close scanner"
          >
            ✕
          </button>
        </div>

        {cameraError ? (
          <div style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "1rem", borderRadius: "0.5rem", fontSize: "0.9rem", marginBottom: "1rem" }}>
            {cameraError}
          </div>
        ) : (
          <div
            id="smartnum-qr-reader"
            style={{ width: "100%", minHeight: "280px", borderRadius: "0.75rem", overflow: "hidden", backgroundColor: "#0f172a", marginBottom: "0.75rem" }}
          />
        )}

        <p style={{ margin: 0, fontSize: "0.82rem", color: "#64748b" }}>
          Point your camera at the SmartNum classroom screen. Camera stream is used only for scanning and is never recorded.
        </p>
      </div>
    </div>
  );
}
