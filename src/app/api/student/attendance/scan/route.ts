import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { getAttendanceSettings } from "@/server/attendance/settings";
import { verifyAndConsumeScan } from "@/server/attendance/qr";

const scanSchema = z
  .object({
    token: z.string().trim().min(10).max(200).optional(),
    code: z.string().trim().regex(/^\d{6}$/, "Code must be 6 digits.").optional(),
    sessionId: z.string().trim().min(1).optional(),
  })
  .refine((d) => Boolean(d.token) || (Boolean(d.code) && Boolean(d.sessionId)), {
    message: "Provide either a QR token or a 6-digit code with a session.",
  });

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Please sign in to mark attendance." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE") {
    return NextResponse.json({ error: "Account is suspended." }, { status: 403 });
  }

  const settings = await getAttendanceSettings();
  if (!settings.attendanceEnabled) {
    return NextResponse.json(
      { error: "Attendance is not enabled yet." },
      { status: 403 },
    );
  }

  try {
    const body = await request.json();
    const parsed = scanSchema.parse(body);

    const ip = request.headers.get("x-forwarded-for") || undefined;
    const userAgent = request.headers.get("user-agent") || undefined;

    const result = await verifyAndConsumeScan({
      userId: session.user.id,
      token: parsed.token,
      code: parsed.code,
      sessionId: parsed.sessionId,
      ip,
      userAgent,
    });

    if (!result.ok) {
      const status =
        result.code === "RATE_LIMITED"
          ? 429
          : result.code === "NOT_ELIGIBLE"
            ? 403
            : 400;
      return NextResponse.json({ error: result.message, code: result.code }, { status });
    }

    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Invalid scan payload." },
        { status: 422 },
      );
    }
    const message = error instanceof Error ? error.message : "Failed to mark attendance.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
