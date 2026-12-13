import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import {
  getAttendanceSettings,
  updateAttendanceSettings,
} from "@/server/attendance/settings";

const updateSettingsSchema = z.object({
  attendanceEnabled: z.boolean().optional(),
  qrRefreshSec: z.number().int().min(10).max(120).optional(),
  qrGraceSec: z.number().int().min(0).max(30).optional(),
  lateAfterMin: z.number().int().min(0).max(180).nullable().optional(),
  lateCountsAsPresent: z.boolean().optional(),
  excludeApprovedLeaveFromTotal: z.boolean().optional(),
  instructorEditWindowHours: z.number().int().min(1).max(720).optional(),
  scanRateLimitPerMin: z.number().int().min(3).max(60).optional(),
  autoCloseAfterMin: z.number().int().min(5).max(240).optional(),
  instructorCanApproveLeave: z.boolean().optional(),
  requirePin: z.boolean().optional(),
  oneDevicePerSession: z.boolean().optional(),
  requireGeolocation: z.boolean().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Super Admin permission required." }, { status: 403 });
  }

  const data = await getAttendanceSettings();
  return NextResponse.json({ data });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Super Admin permission required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = updateSettingsSchema.parse(body);
    const data = await updateAttendanceSettings(session.user.id, parsed);
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid input." }, { status: 422 });
    }
    const message = error instanceof Error ? error.message : "Failed to update settings.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
