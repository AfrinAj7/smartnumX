import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/rbac";
import {
  DeliveryMode,
  EnrollmentStatus,
  LeaveStatus,
  ProductMode,
  ProductType,
  SessionAttendanceStatus,
  SessionStatus,
} from "@prisma/client";
import { assertCanManageSessionCourse, lazyCloseIfExpired } from "./sessions";
import { getAttendanceSettings } from "./settings";
import { isDateCoveredByLeave } from "./leave";
import {
  computeAttendancePercentage,
  computeEffectiveAttendanceStatus,
} from "./reports";
import { logAttendanceAudit } from "./audit";

function buildCourseScopeWhere(actor: Actor) {
  if (actor.role === "SUPER_ADMIN") {
    return { productType: ProductType.COURSE, deletedAt: null };
  }
  return {
    productType: ProductType.COURSE,
    deletedAt: null,
    instructorId: actor.id,
  };
}

export async function getAttendanceOverview(actor: Actor) {
  const settings = await getAttendanceSettings();
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const courseWhere = buildCourseScopeWhere(actor);

  const [courses, todaySessions, recentClosedSessions] = await Promise.all([
    db.course.findMany({
      where: {
        ...courseWhere,
        mode: { in: [ProductMode.PHYSICAL, ProductMode.BOTH] },
      },
      select: { id: true, title: true, slug: true, minAttendancePct: true },
      orderBy: { title: "asc" },
    }),
    db.classSession.findMany({
      where: {
        course: courseWhere,
        startsAt: { gte: startOfDay, lte: endOfDay },
      },
      include: {
        course: { select: { id: true, title: true } },
        centre: { select: { id: true, name: true } },
        _count: { select: { records: true } },
      },
      orderBy: { startsAt: "asc" },
    }),
    db.classSession.findMany({
      where: {
        course: courseWhere,
        attendanceStatus: SessionStatus.CLOSED,
      },
      select: {
        id: true,
        courseId: true,
        startsAt: true,
        records: { select: { userId: true, status: true } },
      },
      orderBy: { startsAt: "desc" },
      take: 200,
    }),
  ]);

  let totalPresentOrLate = 0;
  let totalRecords = 0;

  const studentStats = new Map<
    string,
    { present: number; late: number; total: number; courseId: string }
  >();

  for (const s of recentClosedSessions) {
    for (const r of s.records) {
      totalRecords += 1;
      if (
        r.status === SessionAttendanceStatus.PRESENT ||
        (settings.lateCountsAsPresent && r.status === SessionAttendanceStatus.LATE)
      ) {
        totalPresentOrLate += 1;
      }

      if (s.courseId) {
        const key = `${r.userId}:${s.courseId}`;
        const prev = studentStats.get(key) ?? {
          present: 0,
          late: 0,
          total: 0,
          courseId: s.courseId,
        };
        prev.total += 1;
        if (r.status === SessionAttendanceStatus.PRESENT) prev.present += 1;
        if (r.status === SessionAttendanceStatus.LATE) prev.late += 1;
        studentStats.set(key, prev);
      }
    }
  }

  const avgAttendancePct =
    totalRecords > 0 ? Math.round((totalPresentOrLate / totalRecords) * 1000) / 10 : 100;

  // Compute low-attendance students (< 75% or course minAttendancePct)
  const courseMinMap = new Map(
    courses.map((c) => [c.id, { title: c.title, minPct: c.minAttendancePct ?? 75 }]),
  );

  const lowAttendanceKeys: Array<{
    userId: string;
    courseId: string;
    courseTitle: string;
    pct: number;
    threshold: number;
    attended: number;
    total: number;
  }> = [];

  for (const [key, stat] of studentStats.entries()) {
    const [userId, courseId] = key.split(":");
    const courseInfo = courseMinMap.get(courseId);
    const threshold = courseInfo?.minPct ?? 75;
    if (threshold <= 0 || stat.total === 0) continue;

    const { pct, numerator, denominator } = computeAttendancePercentage({
      present: stat.present,
      late: stat.late,
      totalFinalized: stat.total,
      approvedLeaveCount: 0,
      lateCountsAsPresent: settings.lateCountsAsPresent,
      excludeApprovedLeaveFromTotal: false,
    });

    if (pct < threshold) {
      lowAttendanceKeys.push({
        userId,
        courseId,
        courseTitle: courseInfo?.title ?? "Course",
        pct,
        threshold,
        attended: numerator,
        total: denominator,
      });
    }
  }

  const lowUserIds = Array.from(new Set(lowAttendanceKeys.map((l) => l.userId)));
  const lowUsers = lowUserIds.length
    ? await db.user.findMany({
        where: { id: { in: lowUserIds } },
        select: { id: true, name: true, email: true },
      })
    : [];
  const userMap = new Map(lowUsers.map((u) => [u.id, u]));

  const lowAttendanceStudents = lowAttendanceKeys
    .map((item) => ({
      ...item,
      userName: userMap.get(item.userId)?.name ?? null,
      email: userMap.get(item.userId)?.email ?? "",
    }))
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 20);

  return {
    attendanceEnabled: settings.attendanceEnabled,
    avgAttendancePct,
    todaySessions,
    lowAttendanceStudents,
    courses,
  };
}

export async function listAdminSessions(
  actor: Actor,
  filters: {
    courseId?: string;
    status?: SessionStatus | "ALL";
    page?: number;
    pageSize?: number;
  },
) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(10, filters.pageSize ?? 20));
  const skip = (page - 1) * pageSize;

  const courseWhere = buildCourseScopeWhere(actor);
  const where = {
    course: courseWhere,
    ...(filters.courseId ? { courseId: filters.courseId } : {}),
    ...(filters.status && filters.status !== "ALL"
      ? { attendanceStatus: filters.status }
      : {}),
  };

  const [total, sessions, courses, centres] = await Promise.all([
    db.classSession.count({ where }),
    db.classSession.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: { startsAt: "desc" },
      include: {
        course: { select: { id: true, title: true, slug: true } },
        batch: { select: { id: true, name: true, code: true } },
        centre: { select: { id: true, name: true } },
        _count: { select: { records: true } },
      },
    }),
    db.course.findMany({
      where: {
        ...courseWhere,
        mode: { in: [ProductMode.PHYSICAL, ProductMode.BOTH] },
      },
      select: { id: true, title: true, slug: true, centreId: true },
      orderBy: { title: "asc" },
    }),
    db.centre.findMany({
      where: { isActive: true },
      select: { id: true, name: true, city: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    sessions,
    courses,
    centres,
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function updateSessionQrSettings(
  actor: Actor,
  sessionId: string,
  patch: {
    qrRefreshSec?: number;
    qrGraceSec?: number;
    lateAfterMin?: number | null;
    requirePin?: boolean;
  },
) {
  const session = await db.classSession.findUnique({
    where: { id: sessionId },
    include: { batch: { select: { courseId: true } } },
  });
  if (!session) throw new Error("Session not found.");

  const courseId = session.courseId ?? session.batch?.courseId;
  if (!courseId) throw new Error("Session is not linked to a course.");
  await assertCanManageSessionCourse(actor, courseId);

  if (session.attendanceStatus === SessionStatus.CLOSED || session.attendanceStatus === SessionStatus.CANCELLED) {
    throw new Error("Cannot edit settings on a closed or cancelled session.");
  }

  const qrRefreshSec =
    patch.qrRefreshSec !== undefined
      ? Math.min(120, Math.max(10, Math.round(patch.qrRefreshSec)))
      : session.qrRefreshSec;
  const qrGraceSec =
    patch.qrGraceSec !== undefined
      ? Math.min(30, Math.max(0, Math.round(patch.qrGraceSec)))
      : session.qrGraceSec;

  const updated = await db.classSession.update({
    where: { id: sessionId },
    data: {
      qrRefreshSec,
      qrGraceSec,
      lateAfterMin:
        patch.lateAfterMin !== undefined ? patch.lateAfterMin : session.lateAfterMin,
      requirePin:
        patch.requirePin !== undefined ? patch.requirePin : session.requirePin,
    },
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: "SESSION_SETTINGS_UPDATE",
    sessionId,
    before: {
      qrRefreshSec: session.qrRefreshSec,
      qrGraceSec: session.qrGraceSec,
      lateAfterMin: session.lateAfterMin,
    },
    after: {
      qrRefreshSec: updated.qrRefreshSec,
      qrGraceSec: updated.qrGraceSec,
      lateAfterMin: updated.lateAfterMin,
    },
  });

  return updated;
}

export async function getLiveSessionData(
  actor: Actor,
  sessionId: string,
  search?: string,
) {
  await lazyCloseIfExpired(sessionId);

  const session = await db.classSession.findUnique({
    where: { id: sessionId },
    include: {
      course: { select: { id: true, title: true, slug: true } },
      batch: { select: { id: true, name: true, courseId: true } },
      centre: { select: { id: true, name: true } },
    },
  });
  if (!session) throw new Error("Session not found.");

  const courseId = session.courseId ?? session.batch?.courseId;
  if (!courseId) throw new Error("Session is not linked to a course.");
  await assertCanManageSessionCourse(actor, courseId);

  const [enrollments, records, recentScans, auditLogs] = await Promise.all([
    db.enrollment.findMany({
      where: {
        courseId,
        status: EnrollmentStatus.ACTIVE,
        deliveryMode: { in: [DeliveryMode.PHYSICAL, DeliveryMode.HYBRID] },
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
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
      orderBy: { user: { name: "asc" } },
    }),
    db.attendanceRecord.findMany({
      where: { sessionId },
    }),
    db.attendanceScanAttempt.findMany({
      where: { sessionId },
      orderBy: { at: "desc" },
      take: 15,
    }),
    db.attendanceAuditLog.findMany({
      where: { sessionId, action: "MANUAL_MARK" },
      orderBy: { at: "desc" },
      take: 50,
    }),
  ]);

  const recordMap = new Map(records.map((r) => [r.userId, r]));
  const auditByUser = new Map<string, typeof auditLogs>();
  for (const log of auditLogs) {
    if (!log.userId) continue;
    const list = auditByUser.get(log.userId) ?? [];
    list.push(log);
    auditByUser.set(log.userId, list);
  }

  const searchLower = search?.trim().toLowerCase() || "";

  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;
  let unmarkedCount = 0;

  const roster = enrollments
    .map((enr) => {
      const rec = recordMap.get(enr.userId) ?? null;
      if (!rec) unmarkedCount += 1;
      else if (rec.status === SessionAttendanceStatus.PRESENT) presentCount += 1;
      else if (rec.status === SessionAttendanceStatus.LATE) lateCount += 1;
      else if (rec.status === SessionAttendanceStatus.ABSENT) absentCount += 1;

      return {
        userId: enr.userId,
        enrollmentId: enr.id,
        name: enr.user.name,
        email: enr.user.email,
        phone: enr.user.phone,
        deliveryMode: enr.deliveryMode,
        status: rec?.status ?? null,
        method: rec?.method ?? null,
        markedAt: rec?.markedAt ?? null,
        note: rec?.note ?? null,
        history: auditByUser.get(enr.userId) ?? [],
      };
    })
    .filter((item) => {
      if (!searchLower) return true;
      return (
        (item.name?.toLowerCase().includes(searchLower) ?? false) ||
        item.email.toLowerCase().includes(searchLower) ||
        (item.phone?.includes(searchLower) ?? false)
      );
    });

  const enrolledCount = enrollments.length;
  const attendedCount = presentCount + lateCount;
  const attendancePct =
    enrolledCount > 0 ? Math.round((attendedCount / enrolledCount) * 1000) / 10 : 0;

  // Map user names onto recentScans
  const scanUserMap = new Map(
    enrollments.map((e) => [e.userId, e.user.name || e.user.email]),
  );

  return {
    session,
    counts: {
      enrolled: enrolledCount,
      present: presentCount,
      late: lateCount,
      absent: absentCount,
      unmarked: unmarkedCount,
      attendancePct,
    },
    roster,
    recentScans: recentScans.map((s) => ({
      ...s,
      userName: scanUserMap.get(s.userId) ?? s.userId,
    })),
  };
}

export interface ReportFilters {
  courseId?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export async function getAttendanceReports(actor: Actor, filters: ReportFilters) {
  const settings = await getAttendanceSettings();
  const courseWhere = buildCourseScopeWhere(actor);

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(10, filters.pageSize ?? 20));

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (filters.fromDate) dateFilter.gte = new Date(`${filters.fromDate}T00:00:00.000Z`);
  if (filters.toDate) dateFilter.lte = new Date(`${filters.toDate}T23:59:59.999Z`);

  const sessions = await db.classSession.findMany({
    where: {
      course: courseWhere,
      attendanceStatus: SessionStatus.CLOSED,
      ...(filters.courseId ? { courseId: filters.courseId } : {}),
      ...(Object.keys(dateFilter).length > 0 ? { startsAt: dateFilter } : {}),
    },
    include: {
      course: { select: { id: true, title: true } },
      records: {
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
        },
      },
    },
    orderBy: { startsAt: "desc" },
  });

  const userIds = Array.from(
    new Set(sessions.flatMap((s) => s.records.map((r) => r.userId))),
  );

  const approvedLeaves = userIds.length
    ? await db.leaveRequest.findMany({
        where: {
          userId: { in: userIds },
          status: LeaveStatus.APPROVED,
          ...(filters.courseId ? { courseId: filters.courseId } : {}),
        },
        select: { userId: true, courseId: true, fromDate: true, toDate: true },
      })
    : [];

  const leaveByUser = new Map<string, typeof approvedLeaves>();
  for (const l of approvedLeaves) {
    const arr = leaveByUser.get(l.userId) ?? [];
    arr.push(l);
    leaveByUser.set(l.userId, arr);
  }

  // Aggregate per-student-per-course summary
  const studentMap = new Map<
    string,
    {
      userId: string;
      userName: string | null;
      email: string;
      courseId: string;
      courseTitle: string;
      present: number;
      late: number;
      absentRaw: number;
      leaveApproved: number;
      totalFinalized: number;
    }
  >();

  const dailyMap = new Map<
    string,
    { date: string; sessionsCount: number; present: number; late: number; absent: number; leaveApproved: number }
  >();

  for (const s of sessions) {
    if (!s.courseId) continue;
    const dateKey = s.startsAt.toISOString().slice(0, 10);
    const day = dailyMap.get(dateKey) ?? {
      date: dateKey,
      sessionsCount: 0,
      present: 0,
      late: 0,
      absent: 0,
      leaveApproved: 0,
    };
    day.sessionsCount += 1;

    for (const r of s.records) {
      const userLeaves = leaveByUser.get(r.userId) ?? [];
      const hasLeave = isDateCoveredByLeave(s.startsAt, userLeaves, s.courseId);
      const effective = computeEffectiveAttendanceStatus(r.status, hasLeave);

      if (effective === "PRESENT") day.present += 1;
      else if (effective === "LATE") day.late += 1;
      else if (effective === "LEAVE_APPROVED") day.leaveApproved += 1;
      else day.absent += 1;

      const key = `${r.userId}:${s.courseId}`;
      const stu = studentMap.get(key) ?? {
        userId: r.userId,
        userName: r.user.name,
        email: r.user.email,
        courseId: s.courseId,
        courseTitle: s.course?.title ?? "Course",
        present: 0,
        late: 0,
        absentRaw: 0,
        leaveApproved: 0,
        totalFinalized: 0,
      };
      stu.totalFinalized += 1;
      if (r.status === SessionAttendanceStatus.PRESENT) stu.present += 1;
      else if (r.status === SessionAttendanceStatus.LATE) stu.late += 1;
      else if (r.status === SessionAttendanceStatus.ABSENT) {
        stu.absentRaw += 1;
        if (effective === "LEAVE_APPROVED") stu.leaveApproved += 1;
      }
      studentMap.set(key, stu);
    }
    dailyMap.set(dateKey, day);
  }

  const searchLower = filters.search?.trim().toLowerCase() || "";
  const allRows = Array.from(studentMap.values())
    .filter((r) => {
      if (!searchLower) return true;
      return (
        (r.userName?.toLowerCase().includes(searchLower) ?? false) ||
        r.email.toLowerCase().includes(searchLower)
      );
    })
    .map((r) => {
      const rawPct = computeAttendancePercentage({
        present: r.present,
        late: r.late,
        totalFinalized: r.totalFinalized,
        approvedLeaveCount: 0,
        lateCountsAsPresent: settings.lateCountsAsPresent,
        excludeApprovedLeaveFromTotal: false,
      }).pct;

      const effectivePct = computeAttendancePercentage({
        present: r.present,
        late: r.late,
        totalFinalized: r.totalFinalized,
        approvedLeaveCount: r.leaveApproved,
        lateCountsAsPresent: settings.lateCountsAsPresent,
        excludeApprovedLeaveFromTotal: settings.excludeApprovedLeaveFromTotal,
      }).pct;

      return {
        ...r,
        absentEffective: Math.max(0, r.absentRaw - r.leaveApproved),
        rawPct,
        effectivePct,
      };
    });

  const total = allRows.length;
  const skip = (page - 1) * pageSize;
  const rows = allRows.slice(skip, skip + pageSize);

  const courses = await db.course.findMany({
    where: {
      ...courseWhere,
      mode: { in: [ProductMode.PHYSICAL, ProductMode.BOTH] },
    },
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });

  return {
    rows,
    daily: Array.from(dailyMap.values()).slice(0, 60),
    courses,
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function exportAttendanceReportBuffer(
  actor: Actor,
  filters: ReportFilters,
  format: "csv" | "xlsx",
) {
  const MAX_EXPORT_ROWS = 5000;
  const full = await getAttendanceReports(actor, {
    ...filters,
    page: 1,
    pageSize: MAX_EXPORT_ROWS,
  });

  const exportData = full.rows.map((r) => ({
    Student: r.userName || "",
    Email: r.email,
    Course: r.courseTitle,
    FinalizedSessions: r.totalFinalized,
    Present: r.present,
    Late: r.late,
    AbsentRaw: r.absentRaw,
    LeaveApproved: r.leaveApproved,
    AbsentEffective: r.absentEffective,
    RawPercentage: `${r.rawPct}%`,
    EffectivePercentage: `${r.effectivePct}%`,
  }));

  const ws = XLSX.utils.json_to_sheet(exportData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Attendance Report");

  const buffer = XLSX.write(wb, {
    type: "buffer",
    bookType: format === "csv" ? "csv" : "xlsx",
  }) as Buffer;

  return {
    buffer,
    truncated: full.meta.total > MAX_EXPORT_ROWS,
    totalRows: full.meta.total,
  };
}
