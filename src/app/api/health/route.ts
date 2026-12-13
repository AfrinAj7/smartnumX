import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAtMs = performance.now();
  try {
    await db.$queryRaw`SELECT 1`;
    const dbMs = Math.round(performance.now() - startedAtMs);
    return NextResponse.json(
      { ok: true, dbMs, timestamp: new Date().toISOString() },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "Server-Timing": `db;dur=${dbMs}`,
        },
      },
    );
  } catch (err: unknown) {
    const dbMs = Math.round(performance.now() - startedAtMs);
    const message = err instanceof Error ? err.message : "Database unreachable";
    return NextResponse.json(
      { ok: false, error: message, dbMs },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
          "Server-Timing": `db;dur=${dbMs}`,
        },
      },
    );
  }
}
