import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getStudentAttendanceSummary } from "@/server/attendance/student-queries";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE") {
    return NextResponse.json({ error: "Account is suspended." }, { status: 403 });
  }

  try {
    const summary = await getStudentAttendanceSummary(session.user.id);
    if (!summary.eligible) {
      return NextResponse.json({ error: summary.reason }, { status: 403 });
    }
    return NextResponse.json({ data: summary });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load attendance.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
