import { AttendanceLiveSessionView } from "@/admin/views/AttendanceLiveSessionView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Live Session | SmartNum Admin",
};

export default async function AdminAttendanceLiveSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AttendanceLiveSessionView sessionId={id} />;
}
