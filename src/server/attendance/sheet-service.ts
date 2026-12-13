import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import { canManageCourse, type Actor } from "@/lib/rbac";
import { assertCanManageSessionCourse } from "./sessions";
import { logAttendanceAudit } from "./audit";

export type MarkStatus = "PRESENT" | "ABSENT";
export type MarkMethod = "TEACHER_TAP" | "SWIPE" | "QR" | "CODE";

export interface SheetStudentRow {
  srNo: number;
  identityId: string;
  name: string;
  studentCode: string;
  email: string;
  isRegisteredUser: boolean; // has verified linked user
  targetClass: string;       // Course.targetClass or "10"
  batchName: string;         // Course.title
  status: MarkStatus | null; // null = Not marked
  method: MarkMethod | null;
  markedAt: Date | null;
  markedByName: string | null;
  remark: string | null;
  isTodayOverride: boolean;
  overrideType?: "ADD" | "EXCLUDE";
}

export interface SheetCounts {
  total: number;
  present: number;
  absent: number;
  notMarked: number;
  attendancePct: number;
}

export interface AttendanceSheetData {
  session: {
    id: string;
    courseId: string;
    courseTitle: string;
    targetClass: string;
    startsAt: Date;
    status: "OPEN" | "FINISHED";
    createdById: string;
    finishedAt: Date | null;
  };
  counts: SheetCounts;
  students: SheetStudentRow[];
}

/**
 * Truncates / normalizes Date to minute precision for clean matching.
 */
export function normalizeSessionStartsAt(input: Date | string): Date {
  const d = new Date(input);
  if (isNaN(d.getTime())) {
    throw new Error("Invalid session date/time");
  }
  // Zero out seconds and milliseconds
  d.setSeconds(0, 0);
  return d;
}

/**
 * Finds or creates an AttendanceSession for the course at the specified date/time.
 * Automatic session creation occurs when teacher selects class + date/time.
 */
export async function getOrCreateSheetSession(
  actor: Actor,
  courseId: string,
  dateTime: Date | string,
): Promise<{ id: string; isNew: boolean }> {
  const startsAt = normalizeSessionStartsAt(dateTime);

  const [course, existing] = await Promise.all([
    db.course.findUnique({
      where: { id: courseId },
      select: { id: true, title: true, instructorId: true, deletedAt: true },
    }),
    db.attendanceSession.findUnique({
      where: {
        courseId_startsAt: {
          courseId,
          startsAt,
        },
      },
      select: { id: true },
    }),
  ]);

  if (!course || course.deletedAt) {
    throw new Error("Course not found or has been deleted.");
  }
  if (!canManageCourse(actor, course.instructorId)) {
    throw new Error("You do not have permission to manage attendance for this course.");
  }

  if (existing) {
    return { id: existing.id, isNew: false };
  }

  // Auto-create
  const created = await db.attendanceSession.create({
    data: {
      courseId,
      startsAt,
      status: "OPEN",
      createdById: actor.id,
    },
    select: { id: true },
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: "SESSION_CREATE",
    attendanceSessionId: created.id,
    reason: `One-screen auto-create at ${startsAt.toISOString()} for course ${courseId}`,
    before: null,
    after: { startsAt: startsAt.toISOString(), status: "OPEN" },
  });

  return { id: created.id, isNew: true };
}

/**
 * Loads the full sheet data for a session:
 * - Base roster from BatchStudent (ACTIVE)
 * - Excludes any students with SessionStudentOverride EXCLUDE
 * - Includes any students with SessionStudentOverride ADD ("Today only")
 * - Merges existing AttendanceMarks
 * - Computes counts
 */
export async function getSheetRoster(
  actor: Actor,
  sessionId: string,
): Promise<AttendanceSheetData> {
  const session = await db.attendanceSession.findUnique({
    where: { id: sessionId },
    include: {
      course: {
        select: {
          id: true,
          title: true,
          targetClass: true,
          instructorId: true,
        },
      },
      overrides: {
        include: {
          identity: {
            include: { user: { select: { id: true, emailVerified: true } } },
          },
        },
      },
      marks: {
        include: {
          identity: true,
        },
      },
    },
  });

  if (!session) {
    throw new Error("Attendance session not found.");
  }
  if (!canManageCourse(actor, session.course.instructorId)) {
    throw new Error("You do not have permission to manage attendance for this course.");
  }

  // Pre-fetch actors for markedByName in parallel with active roster students
  const markerIds = Array.from(
    new Set(
      session.marks
        .map((m) => m.markedById)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const [rosterEntries, markers] = await Promise.all([
    db.batchStudent.findMany({
      where: {
        courseId: session.courseId,
        status: "ACTIVE",
      },
      include: {
        identity: {
          include: {
            user: { select: { id: true, emailVerified: true } },
          },
        },
      },
      orderBy: { identity: { name: "asc" } },
    }),
    markerIds.length
      ? db.user.findMany({
          where: { id: { in: markerIds } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);

  // Build maps of overrides
  const excludeMap = new Set<string>();
  const addOverrides: typeof session.overrides = [];
  for (const ov of session.overrides) {
    if (ov.type === "EXCLUDE") {
      excludeMap.add(ov.identityId);
    } else if (ov.type === "ADD") {
      addOverrides.push(ov);
    }
  }

  // Marks map: identityId -> AttendanceMark
  const marksMap = new Map<string, (typeof session.marks)[number]>();
  for (const m of session.marks) {
    marksMap.set(m.identityId, m);
  }

  const markerNameMap = new Map(markers.map((u) => [u.id, u.name]));

  const rawRows: Array<{
    identity: {
      id: string;
      name: string;
      studentCode: string;
      emailLower: string;
      user: { id: string; emailVerified: Date | null } | null;
    };
    isTodayOverride: boolean;
    overrideType?: "ADD" | "EXCLUDE";
  }> = [];

  // Add active roster entries (unless excluded for today)
  for (const entry of rosterEntries) {
    if (excludeMap.has(entry.identityId)) {
      continue;
    }
    rawRows.push({
      identity: entry.identity,
      isTodayOverride: false,
    });
  }

  // Add "Today only" overrides
  for (const ov of addOverrides) {
    // Avoid duplicate if somehow already in roster
    if (!rawRows.some((r) => r.identity.id === ov.identityId)) {
      rawRows.push({
        identity: ov.identity,
        isTodayOverride: true,
        overrideType: "ADD",
      });
    }
  }

  // Sort alphabetically by name
  rawRows.sort((a, b) => a.identity.name.localeCompare(b.identity.name));

  const targetClass = session.course.targetClass || "10";
  const batchName = session.course.title;

  let presentCount = 0;
  let absentCount = 0;
  let notMarkedCount = 0;

  const students: SheetStudentRow[] = rawRows.map((row, idx) => {
    const mark = marksMap.get(row.identity.id);
    const status = (mark?.status as MarkStatus) || null;
    const method = (mark?.method as MarkMethod) || null;
    const markedAt = mark?.markedAt || null;
    const markedByName = mark?.markedById
      ? markerNameMap.get(mark.markedById) || "Staff"
      : null;
    const remark = mark?.remark || null;

    if (status === "PRESENT") presentCount++;
    else if (status === "ABSENT") absentCount++;
    else notMarkedCount++;

    return {
      srNo: idx + 1,
      identityId: row.identity.id,
      name: row.identity.name,
      studentCode: row.identity.studentCode,
      email: row.identity.emailLower,
      isRegisteredUser: Boolean(row.identity.user?.emailVerified),
      targetClass,
      batchName,
      status,
      method,
      markedAt,
      markedByName,
      remark,
      isTodayOverride: row.isTodayOverride,
      overrideType: row.overrideType,
    };
  });

  const total = students.length;
  const attendancePct =
    total > 0 ? Math.round((presentCount / total) * 1000) / 10 : 0;

  return {
    session: {
      id: session.id,
      courseId: session.courseId,
      courseTitle: session.course.title,
      targetClass,
      startsAt: session.startsAt,
      status: session.status as "OPEN" | "FINISHED",
      createdById: session.createdById,
      finishedAt: session.finishedAt,
    },
    counts: {
      total,
      present: presentCount,
      absent: absentCount,
      notMarked: notMarkedCount,
      attendancePct,
    },
    students,
  };
}

/**
 * Updates a single student's attendance mark on the sheet.
 * Supported statuses: PRESENT | ABSENT | null (to clear / reset to Not marked).
 */
export async function updateStudentMark(
  actor: Actor,
  sessionId: string,
  identityId: string,
  status: MarkStatus | null,
  method: MarkMethod = "TEACHER_TAP",
  remark?: string | null,
) {
  const session = await db.attendanceSession.findUnique({
    where: { id: sessionId },
    select: { id: true, courseId: true, status: true },
  });
  if (!session) {
    throw new Error("Attendance session not found.");
  }
  await assertCanManageSessionCourse(actor, session.courseId);

  // If status is null, delete mark (cycle back to Not marked)
  if (!status) {
    await db.attendanceMark.deleteMany({
      where: { sessionId, identityId },
    });
    return { status: null };
  }

  const existingMark = await db.attendanceMark.findUnique({
    where: { sessionId_identityId: { sessionId, identityId } },
  });

  const mark = await db.attendanceMark.upsert({
    where: {
      sessionId_identityId: {
        sessionId,
        identityId,
      },
    },
    update: {
      status,
      method,
      markedAt: new Date(),
      markedById: actor.id,
      remark: remark !== undefined ? remark : existingMark?.remark,
    },
    create: {
      sessionId,
      identityId,
      status,
      method,
      markedAt: new Date(),
      markedById: actor.id,
      remark: remark || null,
    },
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: "ATTENDANCE_OVERRIDE",
    attendanceSessionId: sessionId,
    reason: remark || "One-screen status toggle",
    before: existingMark?.status || null,
    after: { status, method, identityId },
  });

  return mark;
}

/**
 * Marks all currently unmarked students in the session roster as PRESENT.
 */
export async function markAllPresent(
  actor: Actor,
  sessionId: string,
): Promise<{ markedCount: number }> {
  const data = await getSheetRoster(actor, sessionId);
  const unmarked = data.students.filter((s) => s.status === null);

  if (unmarked.length === 0) {
    return { markedCount: 0 };
  }

  const now = new Date();
  await db.attendanceMark.createMany({
    data: unmarked.map((student) => ({
      sessionId,
      identityId: student.identityId,
      status: "PRESENT",
      method: "TEACHER_TAP",
      markedAt: now,
      markedById: actor.id,
    })),
    skipDuplicates: true,
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: "ATTENDANCE_OVERRIDE",
    attendanceSessionId: sessionId,
    reason: `Marked all ${unmarked.length} unmarked students present`,
    before: null,
    after: { markedCount: unmarked.length },
  });

  return { markedCount: unmarked.length };
}

/**
 * Finishes the session:
 * 1. Automatically marks all remaining unmarked students as ABSENT (single createMany).
 * 2. Sets session status to FINISHED and records finishedAt.
 */
export async function finishSession(
  actor: Actor,
  sessionId: string,
): Promise<{ finishedAt: Date; markedAbsentCount: number }> {
  const data = await getSheetRoster(actor, sessionId);
  const unmarked = data.students.filter((s) => s.status === null);
  const now = new Date();

  const absentRows = unmarked.map((student) => ({
    sessionId,
    identityId: student.identityId,
    status: "ABSENT",
    method: "TEACHER_TAP",
    markedAt: now,
    markedById: actor.id,
    remark: "Auto-marked absent on session finish",
  }));

  await db.$transaction([
    ...(absentRows.length > 0
      ? [db.attendanceMark.createMany({ data: absentRows, skipDuplicates: true })]
      : []),
    db.attendanceSession.update({
      where: { id: sessionId },
      data: {
        status: "FINISHED",
        finishedAt: now,
      },
    }),
  ]);

  await logAttendanceAudit({
    actorId: actor.id,
    action: "SESSION_CLOSE",
    attendanceSessionId: sessionId,
    reason: `Finished session and marked ${unmarked.length} unmarked students as absent`,
    before: { status: "OPEN" },
    after: { status: "FINISHED", finishedAt: now.toISOString(), markedAbsentCount: unmarked.length },
  });

  return { finishedAt: now, markedAbsentCount: unmarked.length };
}

/**
 * Handles adding a student for "Today only" or excluding an existing student for "Today only".
 */
export async function setTodayStudentOverride(
  actor: Actor,
  sessionId: string,
  identityId: string,
  type: "ADD" | "EXCLUDE",
  remark: string,
) {
  if (!remark || !remark.trim()) {
    throw new Error("A remark is required for attendance overrides.");
  }
  const session = await db.attendanceSession.findUnique({
    where: { id: sessionId },
    select: { id: true, courseId: true },
  });
  if (!session) {
    throw new Error("Attendance session not found.");
  }
  await assertCanManageSessionCourse(actor, session.courseId);

  const override = await db.sessionStudentOverride.upsert({
    where: {
      sessionId_identityId: {
        sessionId,
        identityId,
      },
    },
    update: {
      type,
      remark: remark.trim(),
      byId: actor.id,
    },
    create: {
      sessionId,
      identityId,
      type,
      remark: remark.trim(),
      byId: actor.id,
    },
  });

  // If excluding, also clear any mark for today
  if (type === "EXCLUDE") {
    await db.attendanceMark.deleteMany({
      where: { sessionId, identityId },
    });
  }

  await logAttendanceAudit({
    actorId: actor.id,
    action: "ROSTER_REMOVE",
    attendanceSessionId: sessionId,
    reason: `Override ${type}: ${remark.trim()}`,
    before: null,
    after: { identityId, type, remark: remark.trim() },
  });

  return override;
}

/**
 * Generates an Excel or CSV buffer matching the reference image layout:
 * Columns: Sr. No., Student Name, Student ID, Email, Class, Batch, Status, Method, Remark
 */
export async function exportSheetBuffer(
  actor: Actor,
  sessionId: string,
  format: "xlsx" | "csv",
): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
  const data = await getSheetRoster(actor, sessionId);

  const rows = data.students.map((s) => ({
    "Sr. No.": s.srNo,
    "Student Name": s.name,
    "Student ID": s.studentCode,
    Email: s.email,
    Class: s.targetClass,
    Batch: s.batchName,
    Status: s.status ? (s.status === "PRESENT" ? "Present" : "Absent") : "Not marked",
    Method: s.method || "-",
    Remark: s.remark || "",
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);

  // Auto-fit column widths
  const colWidths = [
    { wch: 8 },  // Sr. No.
    { wch: 24 }, // Student Name
    { wch: 14 }, // Student ID
    { wch: 28 }, // Email
    { wch: 10 }, // Class
    { wch: 20 }, // Batch
    { wch: 12 }, // Status
    { wch: 14 }, // Method
    { wch: 24 }, // Remark
  ];
  worksheet["!cols"] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance");

  const dateStr = new Date(data.session.startsAt)
    .toISOString()
    .slice(0, 10);
  const safeTitle = data.session.courseTitle
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 30);

  if (format === "csv") {
    const csvContent = XLSX.utils.sheet_to_csv(worksheet);
    const buffer = Buffer.from(csvContent, "utf-8");
    return {
      buffer,
      fileName: `Attendance_${safeTitle}_${dateStr}.csv`,
      mimeType: "text/csv; charset=utf-8",
    };
  }

  const xlsxBuffer = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "buffer",
  }) as Buffer;

  return {
    buffer: xlsxBuffer,
    fileName: `Attendance_${safeTitle}_${dateStr}.xlsx`,
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
}
