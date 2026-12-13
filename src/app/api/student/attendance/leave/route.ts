import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { getAttendanceSettings } from "@/server/attendance/settings";
import { hasAnyAttendanceEligibility, getEligibleAttendanceEnrollments } from "@/server/attendance/eligibility";
import { listStudentLeaves, submitLeaveRequest } from "@/server/attendance/leave";

const submitLeaveSchema = z.object({
  courseId: z.string().min(1),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(5, "Please provide a reason (at least 5 characters).").max(1000),
});

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const [settings, eligible] = await Promise.all([
    getAttendanceSettings(),
    hasAnyAttendanceEligibility(session.user.id),
  ]);
  if (!settings.attendanceEnabled || !eligible) {
    return NextResponse.json({ error: "Not eligible for attendance leave." }, { status: 403 });
  }

  const [leaves, enrollments] = await Promise.all([
    listStudentLeaves(session.user.id),
    getEligibleAttendanceEnrollments(session.user.id),
  ]);

  return NextResponse.json({
    data: {
      leaves,
      courses: enrollments.map((e) => ({ id: e.courseId, title: e.course.title })),
    },
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const settings = await getAttendanceSettings();
  if (!settings.attendanceEnabled) {
    return NextResponse.json({ error: "Attendance is not enabled yet." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = submitLeaveSchema.parse(body);

    const created = await submitLeaveRequest(session.user.id, {
      courseId: parsed.courseId,
      fromDate: new Date(`${parsed.fromDate}T00:00:00.000Z`),
      toDate: new Date(`${parsed.toDate}T00:00:00.000Z`),
      reason: parsed.reason,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid input." }, { status: 422 });
    }
    const message = error instanceof Error ? error.message : "Failed to submit leave.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
