import { ClassRosterView } from "@/admin/views/ClassRosterView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Class Roster | SmartNum Admin",
};

export default async function ClassRosterPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  return <ClassRosterView courseId={courseId} />;
}
