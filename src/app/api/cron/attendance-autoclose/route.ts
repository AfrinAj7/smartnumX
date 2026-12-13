import { NextResponse } from "next/server";
import { autoCloseExpiredSessions } from "@/server/attendance/sessions";

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured on this server." },
      { status: 500 },
    );
  }

  const authHeader = request.headers.get("authorization");
  const headerSecret = request.headers.get("x-cron-secret");
  const provided =
    headerSecret ??
    (authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null);

  if (!provided || provided !== cronSecret) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const result = await autoCloseExpiredSessions();
    return NextResponse.json({ data: result });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to auto-close sessions.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
