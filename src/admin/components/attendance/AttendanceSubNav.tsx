"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { label: "Overview", href: "/admin/attendance" },
  { label: "Sessions", href: "/admin/attendance/sessions" },
  { label: "Reports & Export", href: "/admin/attendance/reports" },
  { label: "Leave Requests", href: "/admin/attendance/leave" },
  { label: "Settings", href: "/admin/attendance/settings" },
];

export function AttendanceSubNav() {
  const pathname = usePathname();

  return (
    <div style={{ display: "flex", gap: "0.5rem", borderBottom: "1px solid #e2e8f0", marginBottom: "1.5rem", flexWrap: "wrap" }}>
      {TABS.map((t) => {
        const active =
          t.href === "/admin/attendance"
            ? pathname === "/admin/attendance"
            : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            style={{
              padding: "0.65rem 1.1rem",
              textDecoration: "none",
              fontWeight: 600,
              fontSize: "0.9rem",
              color: active ? "#2563eb" : "#64748b",
              borderBottom: active ? "2px solid #2563eb" : "2px solid transparent",
            }}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
