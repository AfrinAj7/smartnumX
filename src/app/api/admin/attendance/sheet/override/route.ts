import { NextRequest, NextResponse } from "next/server";
import { requireFreshSessionUser } from "@/lib/auth";
import { setTodayStudentOverride } from "@/server/attendance/sheet-service";

export async function POST(req: NextRequest) {
  try {
    const authCheck = await requireFreshSessionUser(["SUPER_ADMIN", "INSTRUCTOR"]);
    if (!authCheck.user) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const actor = { id: authCheck.user.id, role: authCheck.user.role };

    const body = await req.json();
    const { sessionId, identityId, type, remark } = body;

    if (!sessionId || !identityId || !type || !remark) {
      return NextResponse.json(
        { error: "sessionId, identityId, type (ADD|EXCLUDE), and remark are required." },
        { status: 400 },
      );
    }

    if (type !== "ADD" && type !== "EXCLUDE") {
      return NextResponse.json(
        { error: "type must be either 'ADD' or 'EXCLUDE'." },
        { status: 400 },
      );
    }

    const result = await setTodayStudentOverride(actor, sessionId, identityId, type, remark);
    return NextResponse.json({ ok: true, data: result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
