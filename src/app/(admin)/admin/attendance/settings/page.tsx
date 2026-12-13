import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { AttendanceSettingsView } from "@/admin/views/AttendanceSettingsView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Attendance Settings | SmartNum Admin",
};

export default async function AdminAttendanceSettingsPage() {
  const session = await auth();
  if (!session?.user || !hasRole(session.user, ["SUPER_ADMIN"])) {
    redirect("/admin/attendance");
  }
  return <AttendanceSettingsView />;
}
