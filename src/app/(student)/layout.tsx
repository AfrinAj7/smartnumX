import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/web-client/components/layout/WorkspaceShell";
import { getSession, signOut } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { getAttendanceSettings } from "@/server/attendance/settings";
import { hasAnyAttendanceEligibility } from "@/server/attendance/eligibility";

export default async function StudentLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();
  if (!session?.user) redirect("/sign-in?callbackUrl=%2Fdashboard");
  if (session.user.status !== "ACTIVE") {
    await signOut({ redirectTo: "/sign-in?error=suspended" });
  }
  if (session.user.mustChangePassword) redirect("/change-password");
  if (!hasRole(session.user, ["STUDENT", "SUPER_ADMIN", "INSTRUCTOR"])) redirect("/admin");

  const [settings, eligible] = await Promise.all([
    getAttendanceSettings(),
    hasAnyAttendanceEligibility(session.user.id),
  ]);
  const showAttendance = settings.attendanceEnabled && eligible;

  return (
    <WorkspaceShell
      role={session.user.role}
      name={session.user.name ?? session.user.email ?? "Learner"}
      showAttendance={showAttendance}
    >
      {children}
    </WorkspaceShell>
  );
}