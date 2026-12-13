import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import {
  confirmAddStudents,
  listCourseRoster,
  matchExistingAccounts,
  parsePastedRosterText,
  parseRosterSheet,
  previewAddStudents,
  removeStudentFromRoster,
  type RosterInputRow,
} from "@/server/attendance/roster-service";

export async function GET(
  request: Request,
  context: { params: Promise<{ courseId: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])) {
    return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
  }

  try {
    const { courseId } = await context.params;
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || undefined;
    const data = await listCourseRoster(
      { id: session.user.id, role: session.user.role },
      courseId,
      search,
    );
    return NextResponse.json({ data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load class roster.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

const jsonActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("preview"),
    pastedText: z.string().optional(),
    rows: z.array(z.object({ name: z.string(), email: z.string() })).optional(),
  }),
  z.object({
    action: z.literal("confirm"),
    rows: z.array(z.object({ name: z.string(), email: z.string() })).min(1),
    remark: z.string().max(300).optional(),
    countAgainstSeats: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("rerunMatch"),
    dryRun: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("remove"),
    identityId: z.string().min(1),
    remark: z.string().trim().min(3, "Remark is required.").max(300),
    endEnrollmentOnRemove: z.boolean().optional(),
  }),
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ courseId: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])) {
    return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
  }

  const actor = { id: session.user.id, role: session.user.role };

  try {
    const { courseId } = await context.params;
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      const file = fd.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Please upload a CSV or Excel file." }, { status: 400 });
      }
      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: "File must be under 5 MB." }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const rows = parseRosterSheet(buffer, file.name);
      const preview = await previewAddStudents(actor, courseId, rows);
      return NextResponse.json({ data: { preview, rows } });
    }

    const body = await request.json();
    const parsed = jsonActionSchema.parse(body);

    if (parsed.action === "preview") {
      let rows: RosterInputRow[] = [];
      if (parsed.pastedText) {
        rows = parsePastedRosterText(parsed.pastedText);
      } else if (parsed.rows) {
        rows = parsed.rows.map((r, i) => ({
          rowIndex: i + 1,
          name: r.name,
          email: r.email,
        }));
      }
      if (rows.length === 0) {
        return NextResponse.json({ error: "Provide at least one student." }, { status: 400 });
      }
      const preview = await previewAddStudents(actor, courseId, rows);
      return NextResponse.json({ data: { preview, rows } });
    }

    if (parsed.action === "confirm") {
      const rows: RosterInputRow[] = parsed.rows.map((r, i) => ({
        rowIndex: i + 1,
        name: r.name,
        email: r.email,
      }));
      const result = await confirmAddStudents(actor, courseId, rows, {
        remark: parsed.remark,
        countAgainstSeats: parsed.countAgainstSeats,
      });
      return NextResponse.json({ data: result });
    }

    if (parsed.action === "rerunMatch") {
      const result = await matchExistingAccounts(actor, {
        courseId,
        dryRun: parsed.dryRun ?? false,
      });
      return NextResponse.json({ data: result });
    }

    const result = await removeStudentFromRoster(actor, {
      courseId,
      identityId: parsed.identityId,
      remark: parsed.remark,
      endEnrollmentOnRemove: parsed.endEnrollmentOnRemove,
    });
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid input." }, { status: 422 });
    }
    const message = error instanceof Error ? error.message : "Roster operation failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
