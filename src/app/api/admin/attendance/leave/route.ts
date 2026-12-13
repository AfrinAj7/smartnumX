import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { LeaveStatus } from "@prisma/client";
import { listAdminLeaveQueue } from "@/server/attendance/leave";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])) {
    return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status");
  const courseId = searchParams.get("courseId") || undefined;
  const page = parseInt(searchParams.get("page") || "1", 10);
  const pageSize = parseInt(searchParams.get("pageSize") || "20", 10);

  const status =
    statusParam && Object.values(LeaveStatus).includes(statusParam as LeaveStatus)
      ? (statusParam as LeaveStatus)
      : "ALL";

  const data = await listAdminLeaveQueue(
    { id: session.user.id, role: session.user.role },
    { status, courseId, page, pageSize },
  );

  return NextResponse.json({ data });
}
