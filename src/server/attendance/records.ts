import { db } from "@/lib/db";
import type { Actor } from "@/lib/rbac";
import { AttendanceMethod, SessionAttendanceStatus } from "@prisma/client";
import { assertCanManageSessionCourse } from "./sessions";
import { isAttendanceEligible } from "./eligibility";
import { getAttendanceSettings } from "./settings";
import { logAttendanceAudit } from "./audit";

export interface ManualMarkInput {
  sessionId: string;
  userId: string;
  status: SessionAttendanceStatus;
  reason: string;
}

export async function manualMarkAttendance(actor: Actor, input: ManualMarkInput) {
  const reason = input.reason.trim();
  if (!reason) {
    throw new Error("A reason is required for manual attendance changes.");
  }

  const session = await db.classSession.findUnique({
    where: { id: input.sessionId },
    include: { batch: { select: { courseId: true } } },
  });
  if (!session) throw new Error("Session not found.");

  const courseId = session.courseId ?? session.batch?.courseId;
  if (!courseId) throw new Error("Session is not linked to a course.");

  await assertCanManageSessionCourse(actor, courseId);

  // Enforce instructor edit window if actor is not SUPER_ADMIN
  if (actor.role !== "SUPER_ADMIN") {
    const settings = await getAttendanceSettings();
    const referenceTime = session.attendanceClosedAt ?? session.endsAt;
    const hoursElapsed = (Date.now() - referenceTime.getTime()) / (1000 * 60 * 60);
    if (hoursElapsed > settings.instructorEditWindowHours) {
      throw new Error(
        `Instructor edit window (${settings.instructorEditWindowHours}h) has expired. Contact Super Admin.`,
      );
    }
  }

  const eligibility = await isAttendanceEligible(input.userId, {
    sessionId: input.sessionId,
  });
  if (!eligibility.eligible || !eligibility.enrollmentId) {
    throw new Error(eligibility.reason || "Student is not eligible for attendance in this session.");
  }

  const existing = await db.attendanceRecord.findUnique({
    where: { sessionId_userId: { sessionId: input.sessionId, userId: input.userId } },
  });

  const now = new Date();
  const record = await db.attendanceRecord.upsert({
    where: { sessionId_userId: { sessionId: input.sessionId, userId: input.userId } },
    update: {
      status: input.status,
      method: AttendanceMethod.MANUAL,
      markedById: actor.id,
      markedAt: now,
      note: reason,
    },
    create: {
      sessionId: input.sessionId,
      userId: input.userId,
      enrollmentId: eligibility.enrollmentId,
      status: input.status,
      method: AttendanceMethod.MANUAL,
      markedById: actor.id,
      markedAt: now,
      note: reason,
    },
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: "MANUAL_MARK",
    sessionId: input.sessionId,
    recordId: record.id,
    userId: input.userId,
    before: existing ? { status: existing.status, method: existing.method } : null,
    after: { status: record.status, method: record.method },
    reason,
  });

  return record;
}
