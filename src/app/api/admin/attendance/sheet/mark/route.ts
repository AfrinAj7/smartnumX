import { NextRequest, NextResponse } from "next/server";
import { requireFreshSessionUser } from "@/lib/auth";
import { updateStudentMark, MarkStatus, MarkMethod } from "@/server/attendance/sheet-service";

export async function POST(req: NextRequest) {
  const startedAtMs = performance.now();
  try {
    const authCheck = await requireFreshSessionUser(["SUPER_ADMIN", "INSTRUCTOR"]);
    if (!authCheck.user) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const actor = { id: authCheck.user.id, role: authCheck.user.role };

    const body = await req.json();
    const { sessionId, identityId, status, method, remark } = body;

    if (!sessionId || !identityId) {
      return NextResponse.json(
        { error: "sessionId and identityId are required." },
        { status: 400 },
      );
    }

    const validStatuses: Array<MarkStatus | null> = ["PRESENT", "ABSENT", null];
    if (status !== null && status !== undefined && !validStatuses.includes(status)) {
      return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
    }

    const mark = await updateStudentMark(
      actor,
      sessionId,
      identityId,
      status ?? null,
      (method as MarkMethod) || "TEACHER_TAP",
      remark,
    );

    const elapsedMs = Math.round(performance.now() - startedAtMs);
    return NextResponse.json(
      { ok: true, data: mark },
      { headers: { "Server-Timing": `total;dur=${elapsedMs}` } },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
