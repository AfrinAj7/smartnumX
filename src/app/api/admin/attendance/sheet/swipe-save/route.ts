import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireFreshSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertCanManageSessionCourse } from "@/server/attendance/sessions";
import { logAttendanceAudit } from "@/server/attendance/audit";
import { getSheetRoster, MarkStatus, MarkMethod } from "@/server/attendance/sheet-service";

interface BulkMarkInput {
  sessionId: string;
  marks: Array<{
    identityId: string;
    status: MarkStatus;
    method?: MarkMethod;
  }>;
  finalize?: boolean;
}

export async function POST(req: NextRequest) {
  const startedAtMs = performance.now();
  try {
    const authCheck = await requireFreshSessionUser(["SUPER_ADMIN", "INSTRUCTOR"]);
    if (!authCheck.user) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const actor = { id: authCheck.user.id, role: authCheck.user.role };
    const body = (await req.json()) as BulkMarkInput;
    const { sessionId, marks, finalize } = body;

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required." }, { status: 400 });
    }

    const attendanceSession = await db.attendanceSession.findUnique({
      where: { id: sessionId },
      select: { id: true, courseId: true, status: true },
    });

    if (!attendanceSession) {
      return NextResponse.json({ error: "Attendance session not found." }, { status: 404 });
    }

    await assertCanManageSessionCourse(actor, attendanceSession.courseId);

    const now = new Date();
    const validMarks = (marks || []).filter(
      (m) => m.identityId && (m.status === "PRESENT" || m.status === "ABSENT"),
    );

    // If finalize is requested, read active roster + overrides + existing marks in parallel outside tx
    const absentRows: Array<{
      sessionId: string;
      identityId: string;
      status: string;
      method: string;
      markedAt: Date;
      markedById: string;
      remark: string;
    }> = [];

    if (finalize) {
      const [roster, excludes, adds, existingMarks] = await Promise.all([
        db.batchStudent.findMany({
          where: { courseId: attendanceSession.courseId, status: "ACTIVE" },
          select: { identityId: true },
        }),
        db.sessionStudentOverride.findMany({
          where: { sessionId, type: "EXCLUDE" },
          select: { identityId: true },
        }),
        db.sessionStudentOverride.findMany({
          where: { sessionId, type: "ADD" },
          select: { identityId: true },
        }),
        db.attendanceMark.findMany({
          where: { sessionId },
          select: { identityId: true },
        }),
      ]);

      const excludeSet = new Set(excludes.map((e) => e.identityId));
      const markedSet = new Set([
        ...existingMarks.map((em) => em.identityId),
        ...validMarks.map((m) => m.identityId),
      ]);

      const activeIdentityIds = new Set<string>();
      for (const r of roster) {
        if (!excludeSet.has(r.identityId)) activeIdentityIds.add(r.identityId);
      }
      for (const a of adds) activeIdentityIds.add(a.identityId);

      for (const identId of activeIdentityIds) {
        if (!markedSet.has(identId)) {
          absentRows.push({
            sessionId,
            identityId: identId,
            status: "ABSENT",
            method: "SWIPE",
            markedAt: now,
            markedById: actor.id,
            remark: "Auto-marked absent on swipe session finalize",
          });
        }
      }
    }

    const txOps: Prisma.PrismaPromise<unknown>[] = [];

    if (validMarks.length > 0) {
      const valuesSql = validMarks.map((m) =>
        Prisma.sql`(${randomUUID()}, ${sessionId}, ${m.identityId}, ${m.status}, ${m.method || "SWIPE"}, ${now}, ${actor.id})`,
      );
      txOps.push(
        db.$executeRaw`
          INSERT INTO "AttendanceMark" ("id", "sessionId", "identityId", "status", "method", "markedAt", "markedById")
          VALUES ${Prisma.join(valuesSql)}
          ON CONFLICT ("sessionId", "identityId")
          DO UPDATE SET
            "status" = EXCLUDED."status",
            "method" = EXCLUDED."method",
            "markedAt" = EXCLUDED."markedAt",
            "markedById" = EXCLUDED."markedById"
        `,
      );
    }

    if (finalize) {
      if (absentRows.length > 0) {
        txOps.push(
          db.attendanceMark.createMany({
            data: absentRows,
            skipDuplicates: true,
          }),
        );
      }
      txOps.push(
        db.attendanceSession.update({
          where: { id: sessionId },
          data: {
            status: "FINISHED",
            finishedAt: now,
          },
        }),
      );
    }

    if (txOps.length > 0) {
      await db.$transaction(txOps);
    }

    const [refreshed] = await Promise.all([
      getSheetRoster(actor, sessionId),
      logAttendanceAudit({
        actorId: actor.id,
        action: "ATTENDANCE_OVERRIDE",
        attendanceSessionId: sessionId,
        reason: `Swipe mode bulk save: ${validMarks.length} marks saved${finalize ? " (Session finalized)" : ""}`,
        before: null,
        after: { count: validMarks.length, finalize: Boolean(finalize) },
      }),
    ]);

    const elapsedMs = Math.round(performance.now() - startedAtMs);
    return NextResponse.json(
      { ok: true, data: refreshed },
      { headers: { "Server-Timing": `total;dur=${elapsedMs}` } },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
