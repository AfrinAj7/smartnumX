import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { SessionStatus } from "@prisma/client";
import { listAdminSessions } from "@/server/attendance/admin-queries";
import { createAttendanceSession } from "@/server/attendance/sessions";

const createSessionSchema = z.object({
  courseId: z.string().min(1),
  batchId: z.string().optional().nullable(),
  centreId: z.string().optional().nullable(),
  title: z.string().trim().min(2).max(160),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  venue: z.string().max(160).optional().nullable(),
  qrRefreshSec: z.number().int().min(10).max(120).optional(),
  qrGraceSec: z.number().int().min(0).max(30).optional(),
  lateAfterMin: z.number().int().min(0).max(180).optional().nullable(),
  requirePin: z.boolean().optional(),
});

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])) {
    return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const courseId = searchParams.get("courseId") || undefined;
  const statusParam = searchParams.get("status");
  const page = parseInt(searchParams.get("page") || "1", 10);
  const pageSize = parseInt(searchParams.get("pageSize") || "20", 10);

  const status =
    statusParam && Object.values(SessionStatus).includes(statusParam as SessionStatus)
      ? (statusParam as SessionStatus)
      : "ALL";

  try {
    const data = await listAdminSessions(
      { id: session.user.id, role: session.user.role },
      { courseId, status, page, pageSize },
    );
    return NextResponse.json({ data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load sessions.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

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
    const parsed = createSessionSchema.parse(body);

    const created = await createAttendanceSession(
      { id: session.user.id, role: session.user.role },
      {
        courseId: parsed.courseId,
        batchId: parsed.batchId ?? null,
        centreId: parsed.centreId ?? null,
        title: parsed.title,
        startsAt: new Date(parsed.startsAt),
        endsAt: new Date(parsed.endsAt),
        venue: parsed.venue ?? null,
        qrRefreshSec: parsed.qrRefreshSec,
        qrGraceSec: parsed.qrGraceSec,
        lateAfterMin: parsed.lateAfterMin,
        requirePin: parsed.requirePin,
      },
    );

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid input." }, { status: 422 });
    }
    const message = error instanceof Error ? error.message : "Failed to create session.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
