import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { getAttendanceOverview } from "@/server/attendance/admin-queries";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])) {
    return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
  }

  try {
    const data = await getAttendanceOverview({
      id: session.user.id,
      role: session.user.role,
    });
    return NextResponse.json({ data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load overview.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
