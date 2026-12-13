import { NextRequest, NextResponse } from "next/server";
import { requireFreshSessionUser } from "@/lib/auth";
import { markAllPresent } from "@/server/attendance/sheet-service";

export async function POST(req: NextRequest) {
  const startedAtMs = performance.now();
  try {
    const authCheck = await requireFreshSessionUser(["SUPER_ADMIN", "INSTRUCTOR"]);
    if (!authCheck.user) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const actor = { id: authCheck.user.id, role: authCheck.user.role };
    const body = await req.json();
    const { sessionId } = body;
    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required." }, { status: 400 });
    }

    const result = await markAllPresent(actor, sessionId);
    const elapsedMs = Math.round(performance.now() - startedAtMs);
    return NextResponse.json(
      { ok: true, data: result },
      { headers: { "Server-Timing": `total;dur=${elapsedMs}` } },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
