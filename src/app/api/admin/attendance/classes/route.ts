import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { ProductType } from "@prisma/client";

export async function GET() {
  const startedAtMs = performance.now();
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (
    session.user.status !== "ACTIVE" ||
    !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])
  ) {
    return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
  }

  const courses = await db.course.findMany({
    where: {
      deletedAt: null,
      productType: ProductType.COURSE,
      ...(session.user.role === "INSTRUCTOR"
        ? { instructorId: session.user.id }
        : {}),
    },
    select: {
      id: true,
      title: true,
      targetClass: true,
    },
    orderBy: [{ targetClass: "asc" }, { title: "asc" }],
  });

  const elapsedMs = Math.round(performance.now() - startedAtMs);
  return NextResponse.json(
    { data: courses },
    { headers: { "Server-Timing": `total;dur=${elapsedMs}` } },
  );
}
