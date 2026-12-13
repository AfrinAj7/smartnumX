import { db } from "@/lib/db";
import {
  DeliveryMode,
  EnrollmentStatus,
  ProductMode,
  ProductType,
} from "@prisma/client";

export interface EligibilityResult {
  eligible: boolean;
  reason?: string;
  enrollmentId?: string;
  courseId?: string;
  batchId?: string | null;
  deliveryMode?: DeliveryMode | null;
}

const CENTRE_COURSE_MODES: ProductMode[] = [ProductMode.PHYSICAL, ProductMode.BOTH];
const CENTRE_DELIVERY_MODES: DeliveryMode[] = [DeliveryMode.PHYSICAL, DeliveryMode.HYBRID];

/**
 * Single source of truth for Phase 16 attendance eligibility.
 * True ONLY if user has an ACTIVE, non-expired Enrollment in a COURSE product
 * delivered at the centre (Course.mode PHYSICAL/BOTH AND Enrollment.deliveryMode PHYSICAL/HYBRID),
 * matching the session's course and batch (if batch-scoped).
 */
export async function isAttendanceEligible(
  userId: string,
  target: { courseId?: string; sessionId?: string },
): Promise<EligibilityResult> {
  const now = new Date();
  let targetCourseId = target.courseId;
  let targetBatchId: string | null = null;

  if (target.sessionId) {
    const session = await db.classSession.findUnique({
      where: { id: target.sessionId },
      select: {
        id: true,
        courseId: true,
        batchId: true,
        batch: { select: { courseId: true } },
      },
    });
    if (!session) {
      return { eligible: false, reason: "Class session not found." };
    }
    targetCourseId = session.courseId ?? session.batch?.courseId ?? undefined;
    targetBatchId = session.batchId ?? null;
  }

  if (!targetCourseId) {
    return { eligible: false, reason: "Target course could not be resolved." };
  }

  const enrollment = await db.enrollment.findUnique({
    where: {
      userId_courseId: { userId, courseId: targetCourseId },
    },
    include: {
      course: {
        select: {
          id: true,
          productType: true,
          mode: true,
          deletedAt: true,
        },
      },
    },
  });

  if (!enrollment) {
    return { eligible: false, reason: "You are not enrolled in this class." };
  }

  if (enrollment.status !== EnrollmentStatus.ACTIVE) {
    return { eligible: false, reason: "Your enrollment is not active." };
  }

  if (enrollment.expiresAt && enrollment.expiresAt <= now) {
    return { eligible: false, reason: "Your enrollment has expired." };
  }

  if (enrollment.course.deletedAt !== null) {
    return { eligible: false, reason: "This course is archived." };
  }

  if (enrollment.course.productType !== ProductType.COURSE) {
    return {
      eligible: false,
      reason: "Test Series enrollments are not eligible for classroom attendance.",
    };
  }

  if (!enrollment.course.mode || !CENTRE_COURSE_MODES.includes(enrollment.course.mode)) {
    return {
      eligible: false,
      reason: "Online-only courses do not use classroom QR attendance.",
    };
  }

  if (!enrollment.deliveryMode || !CENTRE_DELIVERY_MODES.includes(enrollment.deliveryMode)) {
    return {
      eligible: false,
      reason: "Only Physical or Hybrid centre enrollments are eligible for attendance.",
    };
  }

  if (targetBatchId && enrollment.batchId && enrollment.batchId !== targetBatchId) {
    return {
      eligible: false,
      reason: "You are enrolled in a different batch for this course.",
    };
  }

  return {
    eligible: true,
    enrollmentId: enrollment.id,
    courseId: enrollment.courseId,
    batchId: enrollment.batchId,
    deliveryMode: enrollment.deliveryMode,
  };
}

/**
 * Returns all active centre-eligible tuition enrollments for a student.
 * Used to gate Attendance navigation visibility and student dashboard views.
 */
export async function getEligibleAttendanceEnrollments(userId: string) {
  const now = new Date();
  return db.enrollment.findMany({
    where: {
      userId,
      status: EnrollmentStatus.ACTIVE,
      deliveryMode: { in: CENTRE_DELIVERY_MODES },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      course: {
        productType: ProductType.COURSE,
        deletedAt: null,
        mode: { in: CENTRE_COURSE_MODES },
      },
    },
    include: {
      course: {
        select: {
          id: true,
          title: true,
          slug: true,
          centreId: true,
          centre: { select: { id: true, name: true } },
        },
      },
      batch: {
        select: { id: true, name: true, code: true },
      },
    },
    orderBy: { startedAt: "desc" },
  });
}

const ELIGIBILITY_CACHE_TTL_MS = 60_000;
const eligibilityCache = new Map<string, { value: boolean; expiresAt: number }>();

export function invalidateAttendanceEligibilityCache(userId?: string) {
  if (userId) {
    eligibilityCache.delete(userId);
  } else {
    eligibilityCache.clear();
  }
}

export async function hasAnyAttendanceEligibility(userId: string): Promise<boolean> {
  const nowMs = Date.now();
  const cached = eligibilityCache.get(userId);
  if (cached && cached.expiresAt > nowMs) {
    return cached.value;
  }

  const now = new Date();
  const count = await db.enrollment.count({
    where: {
      userId,
      status: EnrollmentStatus.ACTIVE,
      deliveryMode: { in: CENTRE_DELIVERY_MODES },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      course: {
        productType: ProductType.COURSE,
        deletedAt: null,
        mode: { in: CENTRE_COURSE_MODES },
      },
    },
  });
  const eligible = count > 0;
  eligibilityCache.set(userId, {
    value: eligible,
    expiresAt: nowMs + ELIGIBILITY_CACHE_TTL_MS,
  });
  return eligible;
}
