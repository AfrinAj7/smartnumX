import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import {
  cancelAttendanceSession,
  closeAttendanceSession,
  openAttendanceSession,
} from "@/server/attendance/sessions";
import { updateSessionQrSettings } from "@/server/attendance/admin-queries";

const patchSessionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open") }),
  z.object({ action: z.literal("close") }),
  z.object({ action: z.literal("cancel"), reason: z.string().max(300).optional() }),
  z.object({
    action: z.literal("updateSettings"),
    qrRefreshSec: z.number().int().min(10).max(120).optional(),
    qrGraceSec: z.number().int().min(0).max(30).optional(),
    lateAfterMin: z.number().int().min(0).max(180).nullable().optional(),
    requirePin: z.boolean().optional(),
  }),
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])) {
    return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchSessionSchema.parse(body);
    const actor = { id: session.user.id, role: session.user.role };

    if (parsed.action === "open") {
      const data = await openAttendanceSession(actor, id);
      return NextResponse.json({ data });
    }
    if (parsed.action === "close") {
      const data = await closeAttendanceSession(actor, id);
      return NextResponse.json({ data });
    }
    if (parsed.action === "cancel") {
      const data = await cancelAttendanceSession(actor, id, parsed.reason);
      return NextResponse.json({ data });
    }

    const data = await updateSessionQrSettings(actor, id, {
      qrRefreshSec: parsed.qrRefreshSec,
      qrGraceSec: parsed.qrGraceSec,
      lateAfterMin: parsed.lateAfterMin,
      requirePin: parsed.requirePin,
    });
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid input." }, { status: 422 });
    }
    const message = error instanceof Error ? error.message : "Failed to update session.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
