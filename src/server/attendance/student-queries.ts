import { db } from "@/lib/db";
import { LeaveStatus, SessionAttendanceStatus, SessionStatus } from "@prisma/client";
import { getEligibleAttendanceEnrollments } from "./eligibility";
import { getAttendanceSettings } from "./settings";
import { isDateCoveredByLeave } from "./leave";
import {
  computeAttendancePercentage,
  computeEffectiveAttendanceStatus,
  type EffectiveAttendanceStatus,
} from "./reports";

export async function getStudentAttendanceSummary(userId: string) {
  const settings = await getAttendanceSettings();
  if (!settings.attendanceEnabled) {
    return { eligible: false as const, reason: "Attendance is not enabled yet." };
  }

  const enrollments = await getEligibleAttendanceEnrollments(userId);
  if (enrollments.length === 0) {
    return {
      eligible: false as const,
      reason: "Only centre-enrolled (Physical / Hybrid) tuition students have attendance.",
    };
  }

  const courseIds = enrollments.map((e) => e.courseId);
  const enrollmentByCourse = new Map(enrollments.map((e) => [e.courseId, e]));

  const [sessions, records, approvedLeaves] = await Promise.all([
    db.classSession.findMany({
      where: {
        courseId: { in: courseIds },
        attendanceStatus: { in: [SessionStatus.OPEN, SessionStatus.CLOSED] },
      },
      include: {
        course: { select: { id: true, title: true } },
        centre: { select: { id: true, name: true } },
      },
      orderBy: { startsAt: "desc" },
    }),
    db.attendanceRecord.findMany({
      where: { userId },
      select: {
        sessionId: true,
        status: true,
        method: true,
        markedAt: true,
      },
    }),
    db.leaveRequest.findMany({
      where: {
        userId,
        courseId: { in: courseIds },
        status: LeaveStatus.APPROVED,
      },
      select: { courseId: true, fromDate: true, toDate: true },
    }),
  ]);

  const recordBySession = new Map(records.map((r) => [r.sessionId, r]));

  const now = new Date();
  const currentMonthPrefix = now.toISOString().slice(0, 7);

  let present = 0;
  let late = 0;
  let absentRaw = 0;
  let leaveApproved = 0;
  let totalFinalized = 0;

  let monthPresent = 0;
  let monthLate = 0;
  let monthLeave = 0;
  let monthTotal = 0;

  const openSessions: Array<{
    id: string;
    title: string;
    courseId: string;
    courseTitle: string;
    startsAt: string;
    endsAt: string;
    alreadyMarked: boolean;
  }> = [];

  const history: Array<{
    sessionId: string;
    title: string;
    courseId: string;
    courseTitle: string;
    startsAt: string;
    endsAt: string;
    sessionStatus: string;
    effectiveStatus: EffectiveAttendanceStatus | "UNMARKED";
    markedAt: string | null;
    method: string | null;
  }> = [];

  for (const s of sessions) {
    if (!s.courseId) continue;
    const enr = enrollmentByCourse.get(s.courseId);
    if (!enr) continue;
    // Batch check if both session and enrollment specify a batch
    if (s.batchId && enr.batchId && s.batchId !== enr.batchId) continue;
    // Exclude sessions from before enrollment started
    if (s.startsAt < enr.startedAt && s.attendanceStatus === SessionStatus.CLOSED) {
      continue;
    }

    const rec = recordBySession.get(s.id);

    if (s.attendanceStatus === SessionStatus.OPEN) {
      openSessions.push({
        id: s.id,
        title: s.title,
        courseId: s.courseId,
        courseTitle: s.course?.title ?? "Course",
        startsAt: s.startsAt.toISOString(),
        endsAt: s.endsAt.toISOString(),
        alreadyMarked: Boolean(rec),
      });
    }

    let effectiveStatus: EffectiveAttendanceStatus | "UNMARKED" = "UNMARKED";
    if (rec) {
      const hasLeave = isDateCoveredByLeave(s.startsAt, approvedLeaves, s.courseId);
      effectiveStatus = computeEffectiveAttendanceStatus(rec.status, hasLeave);

      if (s.attendanceStatus === SessionStatus.CLOSED) {
        totalFinalized += 1;
        const isThisMonth = s.startsAt.toISOString().slice(0, 7) === currentMonthPrefix;
        if (isThisMonth) monthTotal += 1;

        if (rec.status === SessionAttendanceStatus.PRESENT) {
          present += 1;
          if (isThisMonth) monthPresent += 1;
        } else if (rec.status === SessionAttendanceStatus.LATE) {
          late += 1;
          if (isThisMonth) monthLate += 1;
        } else if (rec.status === SessionAttendanceStatus.ABSENT) {
          absentRaw += 1;
          if (effectiveStatus === "LEAVE_APPROVED") {
            leaveApproved += 1;
            if (isThisMonth) monthLeave += 1;
          }
        }
      }
    }

    history.push({
      sessionId: s.id,
      title: s.title,
      courseId: s.courseId,
      courseTitle: s.course?.title ?? "Course",
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
      sessionStatus: s.attendanceStatus,
      effectiveStatus,
      markedAt: rec?.markedAt.toISOString() ?? null,
      method: rec?.method ?? null,
    });
  }

  const overall = computeAttendancePercentage({
    present,
    late,
    totalFinalized,
    approvedLeaveCount: leaveApproved,
    lateCountsAsPresent: settings.lateCountsAsPresent,
    excludeApprovedLeaveFromTotal: settings.excludeApprovedLeaveFromTotal,
  });

  const thisMonth = computeAttendancePercentage({
    present: monthPresent,
    late: monthLate,
    totalFinalized: monthTotal,
    approvedLeaveCount: monthLeave,
    lateCountsAsPresent: settings.lateCountsAsPresent,
    excludeApprovedLeaveFromTotal: settings.excludeApprovedLeaveFromTotal,
  });

  return {
    eligible: true as const,
    overview: {
      conducted: totalFinalized,
      attended: present + late,
      missed: Math.max(0, absentRaw - leaveApproved),
      leaveApproved,
      pct: overall.pct,
      thisMonthPct: thisMonth.pct,
    },
    enrollments: enrollments.map((e) => ({
      id: e.id,
      courseId: e.courseId,
      courseTitle: e.course.title,
      deliveryMode: e.deliveryMode,
      centreName: e.course.centre?.name ?? null,
    })),
    openSessions,
    history,
  };
}
