import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { confirmBulkTuitionMapping } from "@/server/enrollments/bulk-tuition-service";

const confirmSchema = z.object({
  jobId: z.string().min(1),
  selectedRowIndices: z.array(z.number().int().positive()).optional(),
  countAgainstSeats: z.boolean().optional().default(false),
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
    const parsed = confirmSchema.parse(body);
    const ip = request.headers.get("x-forwarded-for") || undefined;

    const result = await confirmBulkTuitionMapping({
      jobId: parsed.jobId,
      adminId: session.user.id,
      selectedRowIndices: parsed.selectedRowIndices,
      countAgainstSeats: parsed.countAgainstSeats,
      ip,
    });

    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid request." }, { status: 422 });
    }
    const message = error instanceof Error ? error.message : "Failed to confirm bulk mapping.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
