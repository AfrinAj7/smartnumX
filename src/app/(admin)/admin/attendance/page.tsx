import { AttendanceSheetView } from "@/admin/views/AttendanceSheetView";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasRole } from "@/lib/rbac";
import { getOrCreateSheetSession, getSheetRoster } from "@/server/attendance/sheet-service";
import { ProductType } from "@prisma/client";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Student Attendance Record | SmartNum Admin",
};

export default async function AdminAttendancePage() {
  const session = await getSession();
  if (
    !session?.user ||
    !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])
  ) {
    return <AttendanceSheetView />;
  }

  const actor = { id: session.user.id, role: session.user.role };
  const courses = await db.course.findMany({
    where: {
      deletedAt: null,
      productType: ProductType.COURSE,
      ...(actor.role === "INSTRUCTOR" ? { instructorId: actor.id } : {}),
    },
    select: {
      id: true,
      title: true,
      targetClass: true,
    },
    orderBy: [{ targetClass: "asc" }, { title: "asc" }],
  });

  const firstCourseId = courses[0]?.id ?? "";
  // Compute current IST (UTC+5:30) YYYY-MM-DDTHH:mm for initial server render
  const now = new Date();
  now.setSeconds(0, 0);
  const istOffsetMs = 330 * 60 * 1000;
  const initialDate = new Date(now.getTime() + istOffsetMs)
    .toISOString()
    .slice(0, 16);

  let initialSheetData = null;
  if (firstCourseId) {
    try {
      const { id } = await getOrCreateSheetSession(actor, firstCourseId, now);
      initialSheetData = await getSheetRoster(actor, id);
    } catch {
      initialSheetData = null;
    }
  }

  return (
    <AttendanceSheetView
      initialCourses={courses}
      initialSheetData={initialSheetData}
      initialCourseId={firstCourseId}
      initialDate={initialDate}
    />
  );
}
