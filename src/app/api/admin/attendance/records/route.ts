import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { SessionAttendanceStatus } from "@prisma/client";
import { manualMarkAttendance } from "@/server/attendance/records";

const manualRecordSchema = z.object({
  sessionId: z.string().min(1),
  userId: z.string().min(1),
  status: z.nativeEnum(SessionAttendanceStatus),
  reason: z.string().trim().min(3, "Reason must be at least 3 characters.").max(500),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])) {
    return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = manualRecordSchema.parse(body);

    const record = await manualMarkAttendance(
      { id: session.user.id, role: session.user.role },
      parsed,
    );

    return NextResponse.json({ data: record });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid input." }, { status: 422 });
    }
    const message = error instanceof Error ? error.message : "Failed to update attendance record.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
