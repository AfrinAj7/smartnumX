import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import {
  parseBulkTuitionSheet,
  previewBulkTuitionMapping,
  type BulkInputRow,
} from "@/server/enrollments/bulk-tuition-service";

const jsonPreviewSchema = z.object({
  fileName: z.string().optional(),
  rows: z
    .array(
      z.object({
        rowIndex: z.number().int().positive().optional(),
        email: z.string().optional(),
        phone: z.string().optional(),
        courseSlug: z.string().optional(),
        batchCode: z.string().optional(),
        mode: z.string().optional(),
        startDate: z.string().optional(),
      }),
    )
    .min(1)
    .max(2000),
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
    const contentType = request.headers.get("content-type") ?? "";
    let fileName = "manual-candidates";
    let rows: BulkInputRow[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Please upload a CSV or Excel file." }, { status: 400 });
      }
      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: "File size must be under 5 MB." }, { status: 400 });
      }
      fileName = file.name;
      const buffer = Buffer.from(await file.arrayBuffer());
      rows = parseBulkTuitionSheet(buffer, file.name);
    } else {
      const body = await request.json();
      const parsed = jsonPreviewSchema.parse(body);
      fileName = parsed.fileName ?? "db-candidates";
      rows = parsed.rows.map((r, i) => ({
        rowIndex: r.rowIndex ?? i + 1,
        email: r.email,
        phone: r.phone,
        courseSlug: r.courseSlug,
        batchCode: r.batchCode,
        mode: r.mode,
        startDate: r.startDate,
      }));
    }

    const result = await previewBulkTuitionMapping({
      adminId: session.user.id,
      fileName,
      rows,
    });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid input." }, { status: 422 });
    }
    const message = error instanceof Error ? error.message : "Failed to preview bulk tuition mapping.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
