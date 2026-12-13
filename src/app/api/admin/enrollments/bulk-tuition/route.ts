import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { ProductType } from "@prisma/client";
import {
  generateExistingDataAudit,
  listBulkTuitionJobs,
} from "@/server/enrollments/bulk-tuition-service";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Super Admin permission required." }, { status: 403 });
  }

  try {
    const [audit, jobs, courses] = await Promise.all([
      generateExistingDataAudit(),
      listBulkTuitionJobs(20),
      db.course.findMany({
        where: { productType: ProductType.COURSE, deletedAt: null },
        select: { id: true, title: true, slug: true, mode: true, status: true },
        orderBy: { title: "asc" },
      }),
    ]);

    return NextResponse.json({
      data: {
        audit,
        jobs,
        courses,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load bulk tuition audit.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
