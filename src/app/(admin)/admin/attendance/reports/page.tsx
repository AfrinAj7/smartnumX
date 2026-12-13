import { AttendanceReportsView } from "@/admin/views/AttendanceReportsView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Attendance Reports | SmartNum Admin",
};

export default function AdminAttendanceReportsPage() {
  return <AttendanceReportsView />;
}
