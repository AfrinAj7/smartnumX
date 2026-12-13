"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState } from "react";
import type { AppRole } from "@/lib/rbac";
import { SmartNumWordmark } from "./SmartNumWordmark";

type WorkspaceShellProps = {
  role: AppRole;
  name: string;
  showAttendance?: boolean;
  children: React.ReactNode;
};

type NavItem = {
  label: string;
  href: string | null;
  icon: string;
  badge?: string;
};

const adminNavigation: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: "📊" },
  { label: "Site Content (CMS)", href: "/admin/site-content", icon: "✏️" },
  { label: "Courses & Test Series", href: "/admin/courses", icon: "📚" },
  { label: "Tests & CBT Mocks", href: "/admin/tests", icon: "🎯" },
  { label: "Question Bank", href: "/admin/questions", icon: "📝" },
  { label: "Coupons & Vouchers", href: "/admin/coupons", icon: "🏷️" },
  { label: "Learners & Enrolments", href: "/admin/enrollments", icon: "🎓" },
  { label: "Attendance", href: "/admin/attendance", icon: "📅" },
  { label: "Orders & Demo Payments", href: "/admin/orders", icon: "💳" },
  { label: "Leads & Demo Requests", href: null, icon: "📥", badge: "Soon" },
  { label: "System Settings", href: null, icon: "⚙️", badge: "Soon" },
];

const learnerNavigation: NavItem[] = [
  { label: "My Purchases & Access", href: "/dashboard", icon: "🎓" },
  { label: "Tuition Programmes", href: "/dashboard/my-courses", icon: "📐" },
  { label: "Order History & Invoices", href: "/dashboard/orders", icon: "🧾" },
  { label: "Explore Batches", href: "/batches", icon: "🎓" },
  { label: "Explore Test Series", href: "/test-series", icon: "📝" },
  { label: "1-on-1 Doubts", href: null, icon: "❓", badge: "Soon" },
];

function getInitials(name: string) {
  if (!name) return "SN";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function WorkspaceShell({ role, name, showAttendance = false, children }: WorkspaceShellProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isAdmin = role !== "STUDENT" && pathname.startsWith("/admin");
  const navigation = isAdmin
    ? adminNavigation
    : showAttendance
      ? [
          ...learnerNavigation,
          { label: "My Attendance", href: "/dashboard/attendance", icon: "📅" },
        ]
      : learnerNavigation;
  const initials = getInitials(name);

  return (
    <div className="workspace-shell">
      {/* Mobile Top Bar */}
      <div className="workspace-mobile-bar">
        <SmartNumWordmark suffix={isAdmin ? "Admin" : "Portal"} />
        <button
          type="button"
          className="workspace-mobile-toggle"
          aria-label="Toggle navigation menu"
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen((open) => !open)}
        >
          {sidebarOpen ? "✕" : "☰"}
        </button>
      </div>

      {/* Sidebar Overlay for Mobile */}
      {sidebarOpen && (
        <div
          className="workspace-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside className={`workspace-sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <div className="workspace-brand-block">
          <SmartNumWordmark suffix={isAdmin ? "Teaching Space" : "Learning Space"} />
          <span className="workspace-role-pill">
            {role === "SUPER_ADMIN" ? "Super Admin" : role === "INSTRUCTOR" ? "Instructor" : "Learner"}
          </span>
        </div>

        <nav className="workspace-nav" aria-label={isAdmin ? "Admin navigation" : "Student navigation"}>
          {navigation.map((item) => {
            const isActive = item.href ? pathname === item.href : false;

            return item.href ? (
              <Link
                key={item.label}
                href={item.href}
                className={`workspace-nav-item ${isActive ? "is-active" : ""}`}
                onClick={() => setSidebarOpen(false)}
              >
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                <span className="nav-label">{item.label}</span>
              </Link>
            ) : (
              <span key={item.label} className="workspace-nav-item is-upcoming" aria-disabled="true">
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                <span className="nav-label">{item.label}</span>
                <span className="nav-badge">{item.badge || "Soon"}</span>
              </span>
            );
          })}
        </nav>

        <div className="workspace-sidebar-foot">
          <Link href="/" className="public-site-link">
            <span>View Public Website</span>
            <span aria-hidden="true">↗</span>
          </Link>
          <p className="sidebar-copy">SmartNum Workspace · v1.0</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="workspace-content">
        <header className="workspace-header">
          <div className="workspace-header-title">
            <span className="workspace-header-caption">
              {isAdmin ? "SMARTNUM / ADMIN PANEL" : "SMARTNUM / LEARNER PORTAL"}
            </span>
            <h1>{isAdmin ? "Admin Workspace" : "Learner Dashboard"}</h1>
          </div>

          <div className="workspace-account">
            <Link href="/" className="button button-secondary button-sm header-view-site">
              View Website <span aria-hidden="true">↗</span>
            </Link>
            <div className="workspace-user-card">
              <div className="user-avatar" aria-hidden="true">{initials}</div>
              <div className="user-meta">
                <span className="user-name">{name}</span>
                <span className="user-role-label">{role}</span>
              </div>
            </div>
            <button
              type="button"
              className="workspace-signout-btn"
              onClick={async () => {
                try {
                  await signOut({ redirect: false });
                } catch {
                  // ignore error
                }
                window.location.href = "/sign-in";
              }}
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="workspace-main">{children}</main>
      </div>
    </div>
  );
}