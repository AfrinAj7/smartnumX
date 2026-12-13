import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { matchExistingAccounts } from "@/server/attendance/roster-service";

const matchSchema = z.object({
  courseId: z.string().optional(),
  dryRun: z.boolean().default(true),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Super Admin permission required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = matchSchema.parse(body);
    const data = await matchExistingAccounts(
      { id: session.user.id, role: session.user.role },
      parsed,
    );
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid input." }, { status: 422 });
    }
    const message = error instanceof Error ? error.message : "Failed to match accounts.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
