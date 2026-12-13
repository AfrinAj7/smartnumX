import { AttendanceLeaveQueueView } from "@/admin/views/AttendanceLeaveQueueView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leave Requests | SmartNum Admin",
};

export default function AdminAttendanceLeavePage() {
  return <AttendanceLeaveQueueView />;
}
