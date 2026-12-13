import { db } from "@/lib/db";
import { canManageCourse, type Actor } from "@/lib/rbac";
import {
  AttendanceMethod,
  DeliveryMode,
  EnrollmentStatus,
  ProductMode,
  ProductType,
  SessionAttendanceStatus,
  SessionStatus,
} from "@prisma/client";
import { logAttendanceAudit } from "./audit";
import { getAttendanceSettings } from "./settings";

export interface CreateSessionInput {
  courseId: string;
  batchId?: string | null;
  centreId?: string | null;
  title: string;
  startsAt: Date;
  endsAt: Date;
  venue?: string | null;
  qrRefreshSec?: number;
  qrGraceSec?: number;
  lateAfterMin?: number | null;
  requirePin?: boolean;
}

export async function assertCanManageSessionCourse(actor: Actor, courseId: string) {
  if (actor.role === "SUPER_ADMIN") return;
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { instructorId: true },
  });
  if (!course || !canManageCourse(actor, course.instructorId)) {
    throw new Error("You do not have permission to manage attendance for this course.");
  }
}

export async function createAttendanceSession(actor: Actor, input: CreateSessionInput) {
  await assertCanManageSessionCourse(actor, input.courseId);

  if (input.endsAt <= input.startsAt) {
    throw new Error("Session end time must be after start time.");
  }

  const course = await db.course.findUnique({
    where: { id: input.courseId },
    select: { id: true, productType: true, centreId: true, deletedAt: true },
  });
  if (!course || course.deletedAt) {
    throw new Error("Course not found.");
  }
  if (course.productType !== ProductType.COURSE) {
    throw new Error("Attendance sessions can only be created for Tuition Courses.");
  }

  const settings = await getAttendanceSettings();

  const created = await db.classSession.create({
    data: {
      courseId: input.courseId,
      batchId: input.batchId ?? null,
      centreId: input.centreId ?? course.centreId ?? null,
      title: input.title.trim(),
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      venue: input.venue?.trim() || null,
      status: "scheduled",
      attendanceStatus: SessionStatus.SCHEDULED,
      qrRefreshSec: input.qrRefreshSec ?? settings.qrRefreshSec,
      qrGraceSec: input.qrGraceSec ?? settings.qrGraceSec,
      lateAfterMin: input.lateAfterMin !== undefined ? input.lateAfterMin : settings.lateAfterMin,
      requirePin: input.requirePin ?? settings.requirePin,
      createdById: actor.id,
    },
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: "SESSION_CREATE",
    sessionId: created.id,
    after: { title: created.title, startsAt: created.startsAt, endsAt: created.endsAt },
  });

  return created;
}

export async function openAttendanceSession(actor: Actor, sessionId: string) {
  const session = await db.classSession.findUnique({
    where: { id: sessionId },
    include: { batch: { select: { courseId: true } } },
  });
  if (!session) throw new Error("Session not found.");

  const courseId = session.courseId ?? session.batch?.courseId;
  if (!courseId) throw new Error("Session is not linked to a course.");
  await assertCanManageSessionCourse(actor, courseId);

  if (session.attendanceStatus === SessionStatus.OPEN) {
    return session;
  }
  if (session.attendanceStatus !== SessionStatus.SCHEDULED) {
    throw new Error(`Cannot open session with status ${session.attendanceStatus}.`);
  }

  const now = new Date();
  const updated = await db.classSession.update({
    where: { id: sessionId },
    data: {
      attendanceStatus: SessionStatus.OPEN,
      attendanceOpenedAt: now,
      status: "open",
    },
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: "SESSION_OPEN",
    sessionId,
    before: { attendanceStatus: session.attendanceStatus },
    after: { attendanceStatus: SessionStatus.OPEN, attendanceOpenedAt: now },
  });

  return updated;
}

export async function closeAttendanceSession(
  actor: Actor | { id: string; role: "SYSTEM" },
  sessionId: string,
) {
  const session = await db.classSession.findUnique({
    where: { id: sessionId },
    include: { batch: { select: { courseId: true } } },
  });
  if (!session) throw new Error("Session not found.");

  const courseId = session.courseId ?? session.batch?.courseId;
  if (!courseId) throw new Error("Session is not linked to a course.");

  if (actor.role !== "SYSTEM") {
    await assertCanManageSessionCourse(actor, courseId);
  }

  if (session.attendanceStatus === SessionStatus.CLOSED) {
    return { session, finalizedAbsentCount: 0 };
  }
  if (session.attendanceStatus === SessionStatus.CANCELLED) {
    throw new Error("Cancelled sessions cannot be closed.");
  }

  const now = new Date();

  const finalizedAbsentCount = await db.$transaction(async (tx) => {
    // 1. Mark session closed & revoke active QR tokens
    await tx.classSession.update({
      where: { id: sessionId },
      data: {
        attendanceStatus: SessionStatus.CLOSED,
        attendanceClosedAt: now,
        status: "done",
      },
    });

    await tx.attendanceQrToken.updateMany({
      where: { sessionId, revokedAt: null },
      data: { revokedAt: now },
    });

    // 2. Find eligible enrolled students whose enrollment started <= session.startsAt
    const eligibleEnrollments = await tx.enrollment.findMany({
      where: {
        courseId,
        status: EnrollmentStatus.ACTIVE,
        deliveryMode: { in: [DeliveryMode.PHYSICAL, DeliveryMode.HYBRID] },
        startedAt: { lte: session.startsAt },
        AND: [
          { OR: [{ expiresAt: null }, { expiresAt: { gt: session.startsAt } }] },
          ...(session.batchId
            ? [{ OR: [{ batchId: null }, { batchId: session.batchId }] }]
            : []),
        ],
        course: {
          productType: ProductType.COURSE,
          deletedAt: null,
          mode: { in: [ProductMode.PHYSICAL, ProductMode.BOTH] },
        },
      },
      select: { id: true, userId: true },
    });

    if (eligibleEnrollments.length === 0) return 0;

    // 3. Find students who already have a record for this session
    const existingRecords = await tx.attendanceRecord.findMany({
      where: { sessionId },
      select: { userId: true },
    });
    const markedUserIds = new Set(existingRecords.map((r) => r.userId));

    const missing = eligibleEnrollments.filter((e) => !markedUserIds.has(e.userId));
    if (missing.length === 0) return 0;

    const created = await tx.attendanceRecord.createMany({
      data: missing.map((e) => ({
        sessionId,
        userId: e.userId,
        enrollmentId: e.id,
        status: SessionAttendanceStatus.ABSENT,
        method: AttendanceMethod.AUTO_FINALIZE,
        markedAt: now,
      })),
      skipDuplicates: true,
    });

    return created.count;
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: actor.role === "SYSTEM" ? "SESSION_AUTO_CLOSE" : "SESSION_CLOSE",
    sessionId,
    before: { attendanceStatus: session.attendanceStatus },
    after: {
      attendanceStatus: SessionStatus.CLOSED,
      attendanceClosedAt: now,
      finalizedAbsentCount,
    },
  });

  const updatedSession = await db.classSession.findUnique({ where: { id: sessionId } });
  return { session: updatedSession, finalizedAbsentCount };
}

export async function cancelAttendanceSession(
  actor: Actor,
  sessionId: string,
  reason?: string,
) {
  const session = await db.classSession.findUnique({
    where: { id: sessionId },
    include: { batch: { select: { courseId: true } } },
  });
  if (!session) throw new Error("Session not found.");

  const courseId = session.courseId ?? session.batch?.courseId;
  if (!courseId) throw new Error("Session is not linked to a course.");
  await assertCanManageSessionCourse(actor, courseId);

  if (session.attendanceStatus === SessionStatus.CLOSED) {
    throw new Error("Closed sessions cannot be cancelled.");
  }

  const now = new Date();
  const updated = await db.$transaction(async (tx) => {
    await tx.attendanceQrToken.updateMany({
      where: { sessionId, revokedAt: null },
      data: { revokedAt: now },
    });

    return tx.classSession.update({
      where: { id: sessionId },
      data: {
        attendanceStatus: SessionStatus.CANCELLED,
        status: "cancelled",
      },
    });
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: "SESSION_CANCEL",
    sessionId,
    before: { attendanceStatus: session.attendanceStatus },
    after: { attendanceStatus: SessionStatus.CANCELLED },
    reason: reason ?? null,
  });

  return updated;
}

export async function lazyCloseIfExpired(sessionId: string) {
  const session = await db.classSession.findUnique({
    where: { id: sessionId },
    select: { id: true, attendanceStatus: true, endsAt: true, attendanceOpenedAt: true },
  });
  if (!session || session.attendanceStatus !== SessionStatus.OPEN) return false;

  const settings = await getAttendanceSettings();
  const baseTime = Math.max(
    session.endsAt.getTime(),
    session.attendanceOpenedAt?.getTime() ?? 0,
  );
  const deadline = new Date(baseTime + settings.autoCloseAfterMin * 60 * 1000);
  if (Date.now() >= deadline.getTime()) {
    await closeAttendanceSession({ id: "SYSTEM_CRON", role: "SYSTEM" }, session.id);
    return true;
  }
  return false;
}

export async function autoCloseExpiredSessions() {
  const settings = await getAttendanceSettings();
  const cutoff = new Date(Date.now() - settings.autoCloseAfterMin * 60 * 1000);

  const expiredSessions = await db.classSession.findMany({
    where: {
      attendanceStatus: SessionStatus.OPEN,
      endsAt: { lte: cutoff },
      OR: [
        { attendanceOpenedAt: null },
        { attendanceOpenedAt: { lte: cutoff } },
      ],
    },
    select: { id: true },
  });

  let closedCount = 0;
  let totalFinalizedAbsent = 0;

  for (const s of expiredSessions) {
    const res = await closeAttendanceSession({ id: "SYSTEM_CRON", role: "SYSTEM" }, s.id);
    closedCount += 1;
    totalFinalizedAbsent += res.finalizedAbsentCount;
  }

  return { closedCount, totalFinalizedAbsent };
}
