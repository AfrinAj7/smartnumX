import { AttendanceSessionsView } from "@/admin/views/AttendanceSessionsView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Attendance Sessions | SmartNum Admin",
};

export default function AdminAttendanceSessionsPage() {
  return <AttendanceSessionsView />;
}
