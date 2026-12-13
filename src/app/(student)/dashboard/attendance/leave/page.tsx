import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getAttendanceSettings } from "@/server/attendance/settings";
import { hasAnyAttendanceEligibility } from "@/server/attendance/eligibility";
import { StudentLeaveView } from "@/web-client/views/StudentLeaveView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leave Requests | SmartNum Portal",
};

export default async function StudentLeavePage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in?callbackUrl=%2Fdashboard%2Fattendance%2Fleave");
  }

  const [settings, eligible] = await Promise.all([
    getAttendanceSettings(),
    hasAnyAttendanceEligibility(session.user.id),
  ]);

  if (!settings.attendanceEnabled || !eligible) {
    redirect("/dashboard");
  }

  return <StudentLeaveView />;
}
