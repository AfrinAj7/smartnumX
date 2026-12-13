import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { cancelLeaveRequest } from "@/server/attendance/leave";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const cancelled = await cancelLeaveRequest(session.user.id, id);
    return NextResponse.json({ data: cancelled });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to cancel leave request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
