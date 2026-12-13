import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { undoBulkTuitionJob } from "@/server/enrollments/bulk-tuition-service";

export async function POST(
  request: Request,
  context: { params: Promise<{ jobId: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Super Admin permission required." }, { status: 403 });
  }

  try {
    const { jobId } = await context.params;
    const ip = request.headers.get("x-forwarded-for") || undefined;
    const result = await undoBulkTuitionJob({
      jobId,
      adminId: session.user.id,
      ip,
    });

    return NextResponse.json({ data: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to undo bulk mapping job.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
