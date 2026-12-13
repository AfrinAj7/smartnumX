import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import {
  getOrCreateSheetSession,
  getSheetRoster,
} from "@/server/attendance/sheet-service";

export async function GET(req: NextRequest) {
  const startedAtMs = performance.now();
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])) {
      return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
    }

    const actor = { id: session.user.id, role: session.user.role };

    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get("sessionId");
    const courseId = searchParams.get("courseId");
    const dateTime = searchParams.get("dateTime");

    if (sessionId) {
      const data = await getSheetRoster(actor, sessionId);
      const elapsedMs = Math.round(performance.now() - startedAtMs);
      return NextResponse.json(
        { data },
        { headers: { "Server-Timing": `total;dur=${elapsedMs}` } },
      );
    }

    if (!courseId) {
      return NextResponse.json(
        { error: "courseId is required when sessionId is not provided." },
        { status: 400 },
      );
    }

    const targetDate = dateTime || new Date().toISOString();
    const { id } = await getOrCreateSheetSession(actor, courseId, targetDate);
    const data = await getSheetRoster(actor, id);
    const elapsedMs = Math.round(performance.now() - startedAtMs);

    return NextResponse.json(
      { data },
      { headers: { "Server-Timing": `total;dur=${elapsedMs}` } },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
