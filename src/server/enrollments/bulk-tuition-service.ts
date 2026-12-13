import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import {
  CourseStatus,
  DeliveryMode,
  EnrollmentSource,
  EnrollmentStatus,
  OrderStatus,
  Prisma,
  ProductType,
} from "@prisma/client";

export type BulkRowOutcome =
  | "WILL_ENROLL"
  | "WILL_UPDATE"
  | "ALREADY_ENROLLED"
  | "SKIPPED"
  | "FAILED";

export interface BulkInputRow {
  rowIndex: number;
  email?: string;
  phone?: string;
  courseSlug?: string;
  batchCode?: string;
  mode?: string;
  startDate?: string;
}

export interface BulkPreviewRow {
  rowIndex: number;
  email: string;
  phone: string;
  courseSlug: string;
  batchCode: string;
  requestedMode: string;
  deliveryMode: DeliveryMode | null;
  startDate: string | null;
  outcome: BulkRowOutcome;
  reason: string;
  userId: string | null;
  userName: string | null;
  courseId: string | null;
  courseTitle: string | null;
  batchId: string | null;
  batchName: string | null;
  existingEnrollmentId: string | null;
}

export interface BulkPreviewReport {
  summary: {
    total: number;
    willEnroll: number;
    willUpdate: number;
    alreadyEnrolled: number;
    skipped: number;
    failed: number;
  };
  rows: BulkPreviewRow[];
  execution?: {
    confirmedAt: string;
    confirmedBy: string;
    countAgainstSeats: boolean;
    enrolledCount: number;
    updatedCount: number;
    skippedCount: number;
    failedCount: number;
    createdEnrollmentIds: string[];
    updatedSnapshots: Array<{
      enrollmentId: string;
      before: {
        status: EnrollmentStatus;
        deliveryMode: DeliveryMode | null;
        batchId: string | null;
        source: EnrollmentSource;
      };
    }>;
    seatDecrements: Record<string, number>;
  };
}

export function normalizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  if (digits.length >= 8 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function normalizeDeliveryMode(
  raw?: string | null,
): { valid: boolean; mode: DeliveryMode | null } {
  const cleaned = (raw ?? "").trim().toUpperCase();
  if (!cleaned) {
    return { valid: true, mode: DeliveryMode.PHYSICAL };
  }
  if (cleaned === "ONLINE") {
    return { valid: true, mode: DeliveryMode.ONLINE };
  }
  if (
    cleaned === "PHYSICAL" ||
    cleaned === "OFFLINE" ||
    cleaned === "CENTRE" ||
    cleaned === "CENTER" ||
    cleaned === "CLASSROOM"
  ) {
    return { valid: true, mode: DeliveryMode.PHYSICAL };
  }
  if (cleaned === "HYBRID" || cleaned === "BOTH") {
    return { valid: true, mode: DeliveryMode.HYBRID };
  }
  return { valid: false, mode: null };
}

function normalizeHeaderKey(key: string): string {
  return key.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function formatCellDate(val: unknown): string | undefined {
  if (!val) return undefined;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const yyyy = val.getFullYear();
    const mm = String(val.getMonth() + 1).padStart(2, "0");
    const dd = String(val.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }
  const str = String(val).trim();
  return str || undefined;
}

export function parseBulkTuitionSheet(buffer: Buffer, fileName: string): BulkInputRow[] {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error(`No worksheet found in "${fileName}".`);
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });

  if (rawRows.length === 0) {
    throw new Error("The uploaded sheet has no data rows.");
  }

  return rawRows.map((raw, idx) => {
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      normalized[normalizeHeaderKey(k)] = v;
    }

    const email = String(
      normalized.email ?? normalized.student_email ?? normalized.user_email ?? "",
    ).trim();
    const phone = String(
      normalized.phone ??
        normalized.mobile ??
        normalized.phone_number ??
        normalized.student_phone ??
        "",
    ).trim();
    const courseSlug = String(
      normalized.course_slug ?? normalized.course ?? normalized.batch_slug ?? "",
    ).trim();
    const batchCode = String(
      normalized.batch_code ?? normalized.batch ?? "",
    ).trim();
    const mode = String(
      normalized.mode ?? normalized.delivery_mode ?? "",
    ).trim();
    const startDate = formatCellDate(
      normalized.start_date ?? normalized.started_at ?? normalized.joined_at,
    );

    return {
      rowIndex: idx + 1,
      email,
      phone,
      courseSlug,
      batchCode,
      mode,
      startDate,
    };
  });
}

export async function generateExistingDataAudit() {
  const [courseEnrollments, testSeriesEnrollments, paidOrders] = await Promise.all([
    db.enrollment.findMany({
      where: {
        course: { productType: ProductType.COURSE, deletedAt: null },
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        course: { select: { id: true, title: true, slug: true, mode: true } },
        batch: { select: { id: true, name: true, code: true } },
      },
      orderBy: { startedAt: "desc" },
    }),
    db.enrollment.findMany({
      where: {
        status: EnrollmentStatus.ACTIVE,
        course: { productType: ProductType.TEST_SERIES, deletedAt: null },
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        course: { select: { id: true, title: true, slug: true } },
      },
    }),
    db.order.findMany({
      where: { status: OrderStatus.PAID, deletedAt: null },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        items: {
          include: {
            course: {
              select: { id: true, title: true, slug: true, productType: true, mode: true, deletedAt: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const courseUserIds = new Set(courseEnrollments.map((e) => e.userId));
  const activeCoursePairs = new Set(
    courseEnrollments
      .filter((e) => e.status === EnrollmentStatus.ACTIVE)
      .map((e) => `${e.userId}:${e.courseId}`),
  );

  // (i) Already enrolled in a COURSE with deliveryMode set
  const alreadyEnrolledInCourse = courseEnrollments
    .filter((e) => e.status === EnrollmentStatus.ACTIVE && e.deliveryMode !== null)
    .map((e) => ({
      enrollmentId: e.id,
      userId: e.userId,
      userName: e.user.name,
      email: e.user.email,
      phone: e.user.phone,
      courseSlug: e.course.slug,
      courseTitle: e.course.title,
      deliveryMode: e.deliveryMode,
      batchName: e.batch?.name ?? null,
    }));

  // (iv) Course enrollments missing deliveryMode or batchId
  const incompleteCourseEnrollments = courseEnrollments
    .filter((e) => e.status === EnrollmentStatus.ACTIVE && e.deliveryMode === null)
    .map((e) => ({
      enrollmentId: e.id,
      userId: e.userId,
      userName: e.user.name,
      email: e.user.email,
      phone: e.user.phone,
      courseId: e.courseId,
      courseSlug: e.course.slug,
      courseTitle: e.course.title,
      courseMode: e.course.mode,
      batchId: e.batchId,
    }));

  // (ii) Students with ONLY Test Series enrollments (excluded)
  const testSeriesOnlyMap = new Map<
    string,
    {
      userId: string;
      userName: string | null;
      email: string;
      phone: string | null;
      testSeriesTitles: string[];
    }
  >();
  for (const e of testSeriesEnrollments) {
    if (courseUserIds.has(e.userId)) continue;
    const existing = testSeriesOnlyMap.get(e.userId);
    if (existing) {
      existing.testSeriesTitles.push(e.course.title);
    } else {
      testSeriesOnlyMap.set(e.userId, {
        userId: e.userId,
        userName: e.user.name,
        email: e.user.email,
        phone: e.user.phone,
        testSeriesTitles: [e.course.title],
      });
    }
  }

  // (iii) Students with PAID course orders but no active enrollment
  const paidOrderCandidates: Array<{
    orderId: string;
    invoiceNo: string | null;
    userId: string;
    userName: string | null;
    email: string;
    phone: string | null;
    courseId: string;
    courseSlug: string;
    courseTitle: string;
    courseMode: string | null;
  }> = [];

  for (const order of paidOrders) {
    for (const item of order.items) {
      if (item.course.productType !== ProductType.COURSE || item.course.deletedAt) continue;
      if (!activeCoursePairs.has(`${order.userId}:${item.courseId}`)) {
        paidOrderCandidates.push({
          orderId: order.id,
          invoiceNo: order.invoiceNo,
          userId: order.userId,
          userName: order.user.name,
          email: order.user.email,
          phone: order.user.phone,
          courseId: item.courseId,
          courseSlug: item.course.slug,
          courseTitle: item.course.title,
          courseMode: item.course.mode,
        });
      }
    }
  }

  return {
    alreadyEnrolledInCourse,
    testSeriesOnlyStudents: Array.from(testSeriesOnlyMap.values()),
    paidOrderCandidates,
    incompleteCourseEnrollments,
  };
}

export async function previewBulkTuitionMapping(params: {
  adminId: string;
  fileName?: string;
  rows: BulkInputRow[];
}) {
  const { adminId, fileName, rows } = params;
  if (!rows || rows.length === 0) {
    throw new Error("At least one row is required for preview.");
  }

  const [users, courses, batches] = await Promise.all([
    db.user.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, email: true, phone: true, status: true },
    }),
    db.course.findMany({
      select: {
        id: true,
        slug: true,
        title: true,
        productType: true,
        mode: true,
        status: true,
        deletedAt: true,
      },
    }),
    db.batch.findMany({
      select: { id: true, code: true, name: true, courseId: true },
    }),
  ]);

  const userByEmail = new Map<string, (typeof users)[number]>();
  const usersByPhone = new Map<string, Array<(typeof users)[number]>>();
  for (const u of users) {
    userByEmail.set(u.email.trim().toLowerCase(), u);
    const normPhone = normalizePhone(u.phone);
    if (normPhone) {
      const list = usersByPhone.get(normPhone) ?? [];
      list.push(u);
      usersByPhone.set(normPhone, list);
    }
  }

  const courseBySlug = new Map<string, (typeof courses)[number]>();
  const courseById = new Map<string, (typeof courses)[number]>();
  for (const c of courses) {
    courseBySlug.set(c.slug.trim().toLowerCase(), c);
    courseById.set(c.id, c);
  }

  const batchByCode = new Map<string, (typeof batches)[number]>();
  for (const b of batches) {
    if (b.code) {
      batchByCode.set(b.code.trim().toLowerCase(), b);
    }
  }

  const existingEnrollments = await db.enrollment.findMany({
    select: {
      id: true,
      userId: true,
      courseId: true,
      status: true,
      deliveryMode: true,
      batchId: true,
    },
  });
  const enrollmentMap = new Map<string, (typeof existingEnrollments)[number]>();
  for (const enr of existingEnrollments) {
    enrollmentMap.set(`${enr.userId}:${enr.courseId}`, enr);
  }

  const previewRows: BulkPreviewRow[] = [];

  for (const row of rows) {
    const emailRaw = (row.email ?? "").trim();
    const phoneRaw = (row.phone ?? "").trim();
    const courseSlugRaw = (row.courseSlug ?? "").trim();
    const batchCodeRaw = (row.batchCode ?? "").trim();
    const requestedModeRaw = (row.mode ?? "").trim();

    let matchedUser: (typeof users)[number] | null = null;
    let userIssue: { outcome: BulkRowOutcome; reason: string } | null = null;

    if (emailRaw) {
      matchedUser = userByEmail.get(emailRaw.toLowerCase()) ?? null;
    }
    if (!matchedUser && phoneRaw) {
      const norm = normalizePhone(phoneRaw);
      if (norm) {
        const phoneMatches = usersByPhone.get(norm) ?? [];
        if (phoneMatches.length === 1) {
          matchedUser = phoneMatches[0];
        } else if (phoneMatches.length > 1) {
          userIssue = {
            outcome: "SKIPPED",
            reason: `Ambiguous phone (${phoneMatches.length} accounts share ${norm})`,
          };
        }
      }
    }

    if (!matchedUser && !userIssue) {
      userIssue = {
        outcome: "SKIPPED",
        reason: emailRaw || phoneRaw ? "No matching student account found" : "Missing email and phone",
      };
    }

    // Match batch & course
    const matchedBatch = batchCodeRaw
      ? batchByCode.get(batchCodeRaw.toLowerCase()) ?? null
      : null;

    let matchedCourse = courseSlugRaw
      ? courseBySlug.get(courseSlugRaw.toLowerCase()) ?? null
      : null;

    if (!matchedCourse && matchedBatch) {
      matchedCourse = courseById.get(matchedBatch.courseId) ?? null;
    }

    const modeCheck = normalizeDeliveryMode(requestedModeRaw);

    let outcome: BulkRowOutcome = "WILL_ENROLL";
    let reason = "Ready to enroll";
    let existingEnrollmentId: string | null = null;

    if (userIssue) {
      outcome = userIssue.outcome;
      reason = userIssue.reason;
    } else if (matchedUser && matchedUser.status !== "ACTIVE") {
      outcome = "SKIPPED";
      reason = "Student account is suspended";
    } else if (batchCodeRaw && !matchedBatch) {
      outcome = "FAILED";
      reason = `Batch code "${batchCodeRaw}" not found`;
    } else if (!matchedCourse) {
      outcome = "FAILED";
      reason = courseSlugRaw
        ? `Course "${courseSlugRaw}" not found`
        : "Missing course slug or batch code";
    } else if (matchedCourse.deletedAt !== null || matchedCourse.status === CourseStatus.ARCHIVED) {
      outcome = "FAILED";
      reason = `Course "${matchedCourse.title}" is archived`;
    } else if (matchedCourse.productType !== ProductType.COURSE) {
      outcome = "SKIPPED";
      reason = "Test Series product excluded from tuition attendance mapping";
    } else if (!modeCheck.valid || !modeCheck.mode) {
      outcome = "FAILED";
      reason = `Invalid delivery mode "${requestedModeRaw}". Use PHYSICAL, HYBRID, or ONLINE.`;
    } else if (matchedBatch && matchedBatch.courseId !== matchedCourse.id) {
      outcome = "FAILED";
      reason = `Batch "${batchCodeRaw}" does not belong to "${matchedCourse.slug}"`;
    } else if (matchedUser) {
      const existing = enrollmentMap.get(`${matchedUser.id}:${matchedCourse.id}`);
      if (existing) {
        existingEnrollmentId = existing.id;
        if (
          existing.status === EnrollmentStatus.ACTIVE &&
          existing.deliveryMode === modeCheck.mode &&
          (!matchedBatch || existing.batchId === matchedBatch.id)
        ) {
          outcome = "ALREADY_ENROLLED";
          reason = `Already active (${existing.deliveryMode})`;
        } else {
          outcome = "WILL_UPDATE";
          reason =
            existing.status !== EnrollmentStatus.ACTIVE
              ? `Reactivate ${existing.status} enrollment as ${modeCheck.mode}`
              : `Update delivery mode to ${modeCheck.mode}${matchedBatch ? ` & batch ${matchedBatch.name}` : ""}`;
        }
      } else {
        outcome = "WILL_ENROLL";
        reason = `New ${modeCheck.mode} enrollment`;
      }
    }

    let parsedStartDate: string | null = null;
    if (row.startDate) {
      const dt = new Date(row.startDate);
      if (!Number.isNaN(dt.getTime())) {
        parsedStartDate = dt.toISOString();
      }
    }

    previewRows.push({
      rowIndex: row.rowIndex,
      email: emailRaw,
      phone: phoneRaw,
      courseSlug: matchedCourse?.slug ?? courseSlugRaw,
      batchCode: batchCodeRaw,
      requestedMode: requestedModeRaw || "PHYSICAL",
      deliveryMode: modeCheck.mode,
      startDate: parsedStartDate,
      outcome,
      reason,
      userId: matchedUser?.id ?? null,
      userName: matchedUser?.name ?? null,
      courseId: matchedCourse?.id ?? null,
      courseTitle: matchedCourse?.title ?? null,
      batchId: matchedBatch?.id ?? null,
      batchName: matchedBatch?.name ?? null,
      existingEnrollmentId,
    });
  }

  const report: BulkPreviewReport = {
    summary: {
      total: previewRows.length,
      willEnroll: previewRows.filter((r) => r.outcome === "WILL_ENROLL").length,
      willUpdate: previewRows.filter((r) => r.outcome === "WILL_UPDATE").length,
      alreadyEnrolled: previewRows.filter((r) => r.outcome === "ALREADY_ENROLLED").length,
      skipped: previewRows.filter((r) => r.outcome === "SKIPPED").length,
      failed: previewRows.filter((r) => r.outcome === "FAILED").length,
    },
    rows: previewRows,
  };

  const job = await db.bulkEnrollmentJob.create({
    data: {
      adminId,
      fileName: fileName ?? null,
      status: "PREVIEW",
      report: report as unknown as Prisma.InputJsonValue,
    },
  });

  return { jobId: job.id, report };
}

export async function confirmBulkTuitionMapping(params: {
  jobId: string;
  adminId: string;
  selectedRowIndices?: number[];
  countAgainstSeats?: boolean;
  ip?: string;
}) {
  const { jobId, adminId, selectedRowIndices, countAgainstSeats = false, ip } = params;

  const job = await db.bulkEnrollmentJob.findUnique({ where: { id: jobId } });
  if (!job) {
    throw new Error("Bulk mapping job not found.");
  }
  if (job.status !== "PREVIEW") {
    throw new Error(`Job is already ${job.status} and cannot be confirmed again.`);
  }

  const report = job.report as unknown as BulkPreviewReport;
  const selectedSet = selectedRowIndices ? new Set(selectedRowIndices) : null;

  const actionableRows = report.rows.filter(
    (r) =>
      (r.outcome === "WILL_ENROLL" || r.outcome === "WILL_UPDATE") &&
      r.userId &&
      r.courseId &&
      r.deliveryMode &&
      (!selectedSet || selectedSet.has(r.rowIndex)),
  );

  const createdEnrollmentIds: string[] = [];
  const updatedSnapshots: NonNullable<BulkPreviewReport["execution"]>["updatedSnapshots"] = [];
  const seatDecrements: Record<string, number> = {};

  // Process in transactional chunks of 200
  const CHUNK_SIZE = 200;
  for (let i = 0; i < actionableRows.length; i += CHUNK_SIZE) {
    const chunk = actionableRows.slice(i, i + CHUNK_SIZE);

    await db.$transaction(async (tx) => {
      for (const row of chunk) {
        if (!row.userId || !row.courseId || !row.deliveryMode) continue;

        const existing = await tx.enrollment.findUnique({
          where: {
            userId_courseId: { userId: row.userId, courseId: row.courseId },
          },
        });

        const startedAt = row.startDate ? new Date(row.startDate) : new Date();

        if (!existing) {
          const created = await tx.enrollment.create({
            data: {
              userId: row.userId,
              courseId: row.courseId,
              batchId: row.batchId,
              deliveryMode: row.deliveryMode,
              source: EnrollmentSource.ADMIN_BULK,
              status: EnrollmentStatus.ACTIVE,
              createdById: adminId,
              bulkJobId: jobId,
              startedAt,
            },
          });
          createdEnrollmentIds.push(created.id);

          if (countAgainstSeats && row.deliveryMode !== DeliveryMode.ONLINE) {
            const updatedCourse = await tx.course.updateMany({
              where: { id: row.courseId, seatsLeft: { gt: 0 } },
              data: { seatsLeft: { decrement: 1 } },
            });
            if (updatedCourse.count > 0) {
              seatDecrements[row.courseId] = (seatDecrements[row.courseId] ?? 0) + 1;
            }
          }
        } else {
          updatedSnapshots.push({
            enrollmentId: existing.id,
            before: {
              status: existing.status,
              deliveryMode: existing.deliveryMode,
              batchId: existing.batchId,
              source: existing.source,
            },
          });

          await tx.enrollment.update({
            where: { id: existing.id },
            data: {
              status: EnrollmentStatus.ACTIVE,
              deliveryMode: row.deliveryMode,
              ...(row.batchId ? { batchId: row.batchId } : {}),
              bulkJobId: jobId,
            },
          });
        }
      }
    });
  }

  const finalReport: BulkPreviewReport = {
    ...report,
    execution: {
      confirmedAt: new Date().toISOString(),
      confirmedBy: adminId,
      countAgainstSeats,
      enrolledCount: createdEnrollmentIds.length,
      updatedCount: updatedSnapshots.length,
      skippedCount: report.summary.skipped + report.summary.alreadyEnrolled,
      failedCount: report.summary.failed,
      createdEnrollmentIds,
      updatedSnapshots,
      seatDecrements,
    },
  };

  await db.$transaction([
    db.bulkEnrollmentJob.update({
      where: { id: jobId },
      data: {
        status: "COMPLETED",
        report: finalReport as unknown as Prisma.InputJsonValue,
      },
    }),
    db.auditLog.create({
      data: {
        actorId: adminId,
        action: "BULK_TUITION_ENROLL",
        entityType: "BulkEnrollmentJob",
        entityId: jobId,
        after: {
          enrolledCount: createdEnrollmentIds.length,
          updatedCount: updatedSnapshots.length,
          countAgainstSeats,
        },
        ip: ip ?? null,
      },
    }),
  ]);

  return { jobId, report: finalReport };
}

export async function undoBulkTuitionJob(params: {
  jobId: string;
  adminId: string;
  ip?: string;
}) {
  const { jobId, adminId, ip } = params;
  const job = await db.bulkEnrollmentJob.findUnique({ where: { id: jobId } });
  if (!job) {
    throw new Error("Bulk mapping job not found.");
  }
  if (job.status !== "COMPLETED") {
    throw new Error(`Cannot undo job with status "${job.status}".`);
  }

  const hoursSinceCreated = (Date.now() - job.createdAt.getTime()) / (1000 * 60 * 60);
  if (hoursSinceCreated > 24) {
    throw new Error("The 24-hour undo window for this bulk mapping job has expired.");
  }

  const report = job.report as unknown as BulkPreviewReport;
  const execution = report.execution;
  if (!execution) {
    throw new Error("Execution details missing on this job.");
  }

  await db.$transaction(async (tx) => {
    // 1. Soft-revoke newly created enrollments from this job
    if (execution.createdEnrollmentIds.length > 0) {
      await tx.enrollment.updateMany({
        where: {
          id: { in: execution.createdEnrollmentIds },
          bulkJobId: jobId,
        },
        data: {
          status: EnrollmentStatus.REVOKED,
        },
      });
    }

    // 2. Restore any enrollments that were updated
    for (const snap of execution.updatedSnapshots) {
      await tx.enrollment.update({
        where: { id: snap.enrollmentId },
        data: {
          status: snap.before.status,
          deliveryMode: snap.before.deliveryMode,
          batchId: snap.before.batchId,
          source: snap.before.source,
        },
      });
    }

    // 3. Restore seat counts if decremented
    for (const [courseId, count] of Object.entries(execution.seatDecrements ?? {})) {
      if (count > 0) {
        await tx.course.update({
          where: { id: courseId },
          data: { seatsLeft: { increment: count } },
        });
      }
    }

    // 4. Mark job UNDONE & log to AuditLog
    await tx.bulkEnrollmentJob.update({
      where: { id: jobId },
      data: {
        status: "UNDONE",
        undoneAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "BULK_TUITION_UNDO",
        entityType: "BulkEnrollmentJob",
        entityId: jobId,
        before: {
          enrolledCount: execution.enrolledCount,
          updatedCount: execution.updatedCount,
        },
        after: {
          status: "UNDONE",
        },
        ip: ip ?? null,
      },
    });
  });

  return { success: true, jobId, status: "UNDONE" };
}

export async function listBulkTuitionJobs(limit = 20) {
  const jobs = await db.bulkEnrollmentJob.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  const now = Date.now();
  return jobs.map((j) => {
    const report = j.report as unknown as BulkPreviewReport;
    const within24h = now - j.createdAt.getTime() <= 24 * 60 * 60 * 1000;
    return {
      id: j.id,
      adminId: j.adminId,
      fileName: j.fileName,
      status: j.status,
      createdAt: j.createdAt,
      undoneAt: j.undoneAt,
      canUndo: j.status === "COMPLETED" && within24h,
      summary: report?.summary ?? null,
      execution: report?.execution ?? null,
    };
  });
}
