import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getAttendanceSettings } from "@/server/attendance/settings";
import { hasAnyAttendanceEligibility } from "@/server/attendance/eligibility";
import { StudentAttendanceView } from "@/web-client/views/StudentAttendanceView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Attendance | SmartNum Portal",
};

export default async function StudentAttendancePage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in?callbackUrl=%2Fdashboard%2Fattendance");
  }

  const [settings, eligible] = await Promise.all([
    getAttendanceSettings(),
    hasAnyAttendanceEligibility(session.user.id),
  ]);

  if (!settings.attendanceEnabled || !eligible) {
    redirect("/dashboard");
  }

  return <StudentAttendanceView />;
}
