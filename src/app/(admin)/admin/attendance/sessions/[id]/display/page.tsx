import { AttendanceQrDisplayView } from "@/admin/views/AttendanceQrDisplayView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "QR Display | SmartNum Classroom",
};

export default async function AttendanceQrDisplayPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AttendanceQrDisplayView sessionId={id} />;
}
