import { db } from "@/lib/db";
import type { Actor } from "@/lib/rbac";
import { LeaveStatus } from "@prisma/client";
import { isAttendanceEligible } from "./eligibility";
import { assertCanManageSessionCourse } from "./sessions";
import { getAttendanceSettings } from "./settings";
import { logAttendanceAudit } from "./audit";

export async function submitLeaveRequest(
  userId: string,
  input: { courseId: string; batchId?: string | null; fromDate: Date; toDate: Date; reason: string },
) {
  const reason = input.reason.trim();
  if (reason.length < 5) {
    throw new Error("Please provide a clear reason for your leave request.");
  }
  if (input.toDate < input.fromDate) {
    throw new Error("Leave end date cannot be before start date.");
  }

  const eligibility = await isAttendanceEligible(userId, { courseId: input.courseId });
  if (!eligibility.eligible) {
    throw new Error(eligibility.reason || "You are not eligible to submit leave for this course.");
  }

  const created = await db.leaveRequest.create({
    data: {
      userId,
      courseId: input.courseId,
      batchId: input.batchId ?? eligibility.batchId ?? null,
      fromDate: input.fromDate,
      toDate: input.toDate,
      reason,
      status: LeaveStatus.PENDING,
    },
  });

  return created;
}

export async function cancelLeaveRequest(userId: string, leaveId: string) {
  const leave = await db.leaveRequest.findUnique({ where: { id: leaveId } });
  if (!leave || leave.userId !== userId) {
    throw new Error("Leave request not found.");
  }
  if (leave.status !== LeaveStatus.PENDING) {
    throw new Error("Only pending leave requests can be cancelled.");
  }

  return db.leaveRequest.update({
    where: { id: leaveId },
    data: { status: LeaveStatus.CANCELLED },
  });
}

export async function decideLeaveRequest(
  actor: Actor,
  leaveId: string,
  decision: "APPROVED" | "REJECTED",
  note?: string,
) {
  const leave = await db.leaveRequest.findUnique({ where: { id: leaveId } });
  if (!leave) throw new Error("Leave request not found.");

  if (actor.role !== "SUPER_ADMIN") {
    const settings = await getAttendanceSettings();
    if (!settings.instructorCanApproveLeave) {
      throw new Error("Only Super Admin can approve or reject leave requests.");
    }
    await assertCanManageSessionCourse(actor, leave.courseId);
  }

  if (leave.status !== LeaveStatus.PENDING) {
    throw new Error(`Leave request is already ${leave.status}.`);
  }

  const now = new Date();
  const updated = await db.leaveRequest.update({
    where: { id: leaveId },
    data: {
      status: decision === "APPROVED" ? LeaveStatus.APPROVED : LeaveStatus.REJECTED,
      decidedById: actor.id,
      decidedAt: now,
      decisionNote: note?.trim() || null,
    },
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: "LEAVE_DECISION",
    userId: leave.userId,
    before: { status: leave.status },
    after: { status: updated.status, decisionNote: updated.decisionNote },
    reason: note?.trim() || null,
  });

  // Notify student in-app
  await db.notification.create({
    data: {
      userId: leave.userId,
      type: "ATTENDANCE_LEAVE",
      title: `Leave Request ${decision === "APPROVED" ? "Approved" : "Rejected"}`,
      body: `Your leave request (${leave.fromDate.toISOString().slice(0, 10)} to ${leave.toDate.toISOString().slice(0, 10)}) has been ${decision.toLowerCase()}.${note?.trim() ? ` Note: ${note.trim()}` : ""}`,
      link: "/dashboard/attendance/leave",
    },
  });

  return updated;
}

export async function listStudentLeaves(userId: string) {
  return db.leaveRequest.findMany({
    where: { userId },
    include: {
      course: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function listAdminLeaveQueue(
  actor: Actor,
  filters: {
    status?: LeaveStatus | "ALL";
    courseId?: string;
    page?: number;
    pageSize?: number;
  },
) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(10, filters.pageSize ?? 20));
  const skip = (page - 1) * pageSize;

  const where = {
    ...(actor.role === "INSTRUCTOR" ? { course: { instructorId: actor.id } } : {}),
    ...(filters.courseId ? { courseId: filters.courseId } : {}),
    ...(filters.status && filters.status !== "ALL" ? { status: filters.status } : {}),
  };

  const [total, items] = await Promise.all([
    db.leaveRequest.count({ where }),
    db.leaveRequest.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        course: { select: { id: true, title: true } },
      },
    }),
  ]);

  return {
    items,
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export function isDateCoveredByLeave(
  sessionDate: Date,
  approvedLeaves: Array<{ fromDate: Date; toDate: Date; courseId: string }>,
  courseId: string,
): boolean {
  const ymd = sessionDate.toISOString().slice(0, 10);
  return approvedLeaves.some((l) => {
    if (l.courseId !== courseId) return false;
    const from = l.fromDate.toISOString().slice(0, 10);
    const to = l.toDate.toISOString().slice(0, 10);
    return ymd >= from && ymd <= to;
  });
}
