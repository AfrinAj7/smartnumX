import { createHash, randomBytes, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import {
  AttendanceMethod,
  Prisma,
  ScanResult,
  SessionAttendanceStatus,
  SessionStatus,
} from "@prisma/client";
import { isAttendanceEligible } from "./eligibility";
import { getAttendanceSettings } from "./settings";
import { assertCanManageSessionCourse, lazyCloseIfExpired } from "./sessions";
import { logAttendanceAudit } from "./audit";
import type { Actor } from "@/lib/rbac";

// Short-lived in-memory display cache so concurrent display refreshes within the same
// token window receive the exact same raw token + 6-digit code while DB stores ONLY hashes.
const displayTokenCache = new Map<
  string,
  { tokenId: string; token: string; code: string; expiresAt: Date }
>();

export function hashSecret(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

function generateRawToken(): string {
  return randomBytes(24).toString("base64url");
}

function generateSixDigitCode(): string {
  return String(randomInt(100000, 1000000));
}

export async function getOrMintActiveQrToken(actor: Actor, sessionId: string) {
  await lazyCloseIfExpired(sessionId);

  const session = await db.classSession.findUnique({
    where: { id: sessionId },
    include: { batch: { select: { courseId: true } } },
  });
  if (!session) throw new Error("Session not found.");

  const courseId = session.courseId ?? session.batch?.courseId;
  if (!courseId) throw new Error("Session is not linked to a course.");
  await assertCanManageSessionCourse(actor, courseId);

  if (session.attendanceStatus !== SessionStatus.OPEN) {
    throw new Error("Attendance is not open for this session.");
  }

  const now = new Date();
  const minValidUntil = new Date(now.getTime() + 3000); // mint new if expiring within 3s

  const cached = displayTokenCache.get(sessionId);
  if (cached && cached.expiresAt > minValidUntil) {
    const dbToken = await db.attendanceQrToken.findUnique({
      where: { id: cached.tokenId },
      select: { revokedAt: true },
    });
    if (dbToken && !dbToken.revokedAt) {
      return {
        token: cached.token,
        code: cached.code,
        expiresAt: cached.expiresAt,
        refreshSec: session.qrRefreshSec,
      };
    }
  }

  const rawToken = generateRawToken();
  const rawCode = generateSixDigitCode();
  const expiresAt = new Date(now.getTime() + session.qrRefreshSec * 1000);

  const minted = await db.$transaction(async (tx) => {
    // Revoke any older active tokens for this session before issuing the new one
    await tx.attendanceQrToken.updateMany({
      where: { sessionId, revokedAt: null },
      data: { revokedAt: now },
    });

    return tx.attendanceQrToken.create({
      data: {
        sessionId,
        tokenHash: hashSecret(rawToken),
        codeHash: hashSecret(`${sessionId}:${rawCode}`),
        issuedAt: now,
        expiresAt,
      },
    });
  });

  displayTokenCache.set(sessionId, {
    tokenId: minted.id,
    token: rawToken,
    code: rawCode,
    expiresAt,
  });

  return {
    token: rawToken,
    code: rawCode,
    expiresAt,
    refreshSec: session.qrRefreshSec,
  };
}

export async function refreshQrToken(actor: Actor, sessionId: string) {
  const session = await db.classSession.findUnique({
    where: { id: sessionId },
    include: { batch: { select: { courseId: true } } },
  });
  if (!session) throw new Error("Session not found.");
  const courseId = session.courseId ?? session.batch?.courseId;
  if (!courseId) throw new Error("Session is not linked to a course.");
  await assertCanManageSessionCourse(actor, courseId);

  const now = new Date();
  await db.attendanceQrToken.updateMany({
    where: { sessionId, revokedAt: null },
    data: { revokedAt: now },
  });
  displayTokenCache.delete(sessionId);

  await logAttendanceAudit({
    actorId: actor.id,
    action: "QR_REVOKE",
    sessionId,
  });

  return getOrMintActiveQrToken(actor, sessionId);
}

async function logScanAttempt(params: {
  sessionId?: string | null;
  userId: string;
  result: ScanResult;
  ip?: string;
  userAgent?: string;
}) {
  await db.attendanceScanAttempt.create({
    data: {
      sessionId: params.sessionId ?? null,
      userId: params.userId,
      result: params.result,
      ip: params.ip ?? null,
      userAgent: params.userAgent?.slice(0, 300) ?? null,
    },
  });
}

export interface ScanInput {
  userId: string;
  token?: string;
  code?: string;
  sessionId?: string;
  ip?: string;
  userAgent?: string;
  deviceHash?: string;
}

export async function verifyAndConsumeScan(input: ScanInput) {
  const settings = await getAttendanceSettings();
  const now = new Date();

  // 1. Rate limit per user per minute
  const oneMinAgo = new Date(now.getTime() - 60 * 1000);
  const recentAttempts = await db.attendanceScanAttempt.count({
    where: {
      userId: input.userId,
      at: { gte: oneMinAgo },
    },
  });
  if (recentAttempts >= settings.scanRateLimitPerMin) {
    await logScanAttempt({
      sessionId: input.sessionId,
      userId: input.userId,
      result: ScanResult.RATE_LIMITED,
      ip: input.ip,
      userAgent: input.userAgent,
    });
    return {
      ok: false,
      code: "RATE_LIMITED" as const,
      message: "Too many scan attempts. Please wait a minute and try again.",
    };
  }

  // 2. Look up token or session-scoped 6-digit code
  let qrToken = null;
  if (input.token) {
    qrToken = await db.attendanceQrToken.findUnique({
      where: { tokenHash: hashSecret(input.token.trim()) },
      include: { session: true, attendanceSession: { include: { course: true } } },
    });
  } else if (input.code && input.sessionId) {
    // Attempt limit: max 5 wrong code tries per user per session per minute
    const wrongCodeTries = await db.attendanceScanAttempt.count({
      where: {
        userId: input.userId,
        OR: [
          { sessionId: input.sessionId },
          { attendanceSessionId: input.sessionId },
        ],
        result: { in: [ScanResult.INVALID, ScanResult.EXPIRED] },
        at: { gte: oneMinAgo },
      },
    });
    if (wrongCodeTries >= 5) {
      await logScanAttempt({
        sessionId: input.sessionId,
        userId: input.userId,
        result: ScanResult.RATE_LIMITED,
        ip: input.ip,
        userAgent: input.userAgent,
      });
      return {
        ok: false,
        code: "RATE_LIMITED" as const,
        message: "Too many incorrect code attempts. Wait a minute and try again.",
      };
    }

    qrToken = await db.attendanceQrToken.findFirst({
      where: {
        OR: [
          { sessionId: input.sessionId },
          { attendanceSessionId: input.sessionId },
        ],
        codeHash: hashSecret(`${input.sessionId}:${input.code.trim()}`),
      },
      include: { session: true, attendanceSession: { include: { course: true } } },
      orderBy: { issuedAt: "desc" },
    });
  }

  if (!qrToken) {
    await logScanAttempt({
      sessionId: input.sessionId,
      userId: input.userId,
      result: ScanResult.INVALID,
      ip: input.ip,
      userAgent: input.userAgent,
    });
    return {
      ok: false,
      code: "INVALID" as const,
      message: "Invalid QR code or 6-digit code.",
    };
  }

  // Handle AttendanceSession (Phase 16 simplified one-screen model)
  if (qrToken.attendanceSession) {
    const attSession = qrToken.attendanceSession;
    if (attSession.status !== "OPEN") {
      return {
        ok: false,
        code: "SESSION_CLOSED" as const,
        message: "This attendance session has finished.",
      };
    }
    const validUntil = new Date(qrToken.expiresAt.getTime() + 10 * 1000);
    if (qrToken.revokedAt !== null || now > validUntil) {
      return {
        ok: false,
        code: "EXPIRED" as const,
        message: "This QR code has expired, please scan the latest code.",
      };
    }

    // Find StudentIdentity for this user
    const identity = await db.studentIdentity.findUnique({
      where: { userId: input.userId },
    });
    if (!identity) {
      return {
        ok: false,
        code: "NOT_ELIGIBLE" as const,
        message: "Your account is not mapped to any student roster.",
      };
    }

    // Mark attendance
    const method = input.token ? "QR" : "CODE";
    const existing = await db.attendanceMark.findUnique({
      where: {
        sessionId_identityId: {
          sessionId: attSession.id,
          identityId: identity.id,
        },
      },
    });

    if (existing && existing.status === "PRESENT") {
      return {
        ok: true,
        duplicate: true,
        code: "DUPLICATE" as const,
        status: "PRESENT",
        markedAt: existing.markedAt,
        message: "Attendance already marked for this class.",
      };
    }

    const mark = await db.attendanceMark.upsert({
      where: {
        sessionId_identityId: {
          sessionId: attSession.id,
          identityId: identity.id,
        },
      },
      update: {
        status: "PRESENT",
        method,
        markedAt: now,
      },
      create: {
        sessionId: attSession.id,
        identityId: identity.id,
        status: "PRESENT",
        method,
        markedAt: now,
      },
    });

    return {
      ok: true,
      code: "OK" as const,
      status: mark.status,
      markedAt: mark.markedAt,
      message: "Attendance marked successfully via QR!",
    };
  }

  const session = qrToken.session;
  if (!session) {
    return {
      ok: false,
      code: "INVALID" as const,
      message: "Invalid QR code or 6-digit code.",
    };
  }

  // Lazy auto-close check
  await lazyCloseIfExpired(session.id);

  // 3. Token belongs to requested session (if sessionId supplied)
  if (input.sessionId && session.id !== input.sessionId) {
    await logScanAttempt({
      sessionId: session.id,
      userId: input.userId,
      result: ScanResult.INVALID,
      ip: input.ip,
      userAgent: input.userAgent,
    });
    return {
      ok: false,
      code: "INVALID" as const,
      message: "This QR code belongs to a different class session.",
    };
  }

  // 4. Session must be OPEN
  const freshSession = await db.classSession.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      attendanceStatus: true,
      startsAt: true,
      endsAt: true,
      qrGraceSec: true,
      lateAfterMin: true,
    },
  });

  if (!freshSession || freshSession.attendanceStatus !== SessionStatus.OPEN) {
    await logScanAttempt({
      sessionId: session.id,
      userId: input.userId,
      result: ScanResult.SESSION_CLOSED,
      ip: input.ip,
      userAgent: input.userAgent,
    });
    return {
      ok: false,
      code: "SESSION_CLOSED" as const,
      message: "This session is closed.",
    };
  }

  // 5. Check token not revoked and within expiresAt + graceSec
  const validUntil = new Date(
    qrToken.expiresAt.getTime() + freshSession.qrGraceSec * 1000,
  );
  if (qrToken.revokedAt !== null || now > validUntil) {
    await logScanAttempt({
      sessionId: session.id,
      userId: input.userId,
      result: ScanResult.EXPIRED,
      ip: input.ip,
      userAgent: input.userAgent,
    });
    return {
      ok: false,
      code: "EXPIRED" as const,
      message: "This QR code has expired, scan the latest one.",
    };
  }

  // 6. Eligibility check (single source of truth)
  const eligibility = await isAttendanceEligible(input.userId, {
    sessionId: session.id,
  });
  if (!eligibility.eligible || !eligibility.enrollmentId) {
    await logScanAttempt({
      sessionId: session.id,
      userId: input.userId,
      result: ScanResult.NOT_ELIGIBLE,
      ip: input.ip,
      userAgent: input.userAgent,
    });
    return {
      ok: false,
      code: "NOT_ELIGIBLE" as const,
      message: eligibility.reason || "You are not enrolled in this class.",
    };
  }

  // 7. Determine PRESENT vs LATE using server time
  let recordStatus: SessionAttendanceStatus = SessionAttendanceStatus.PRESENT;
  if (
    freshSession.lateAfterMin !== null &&
    freshSession.lateAfterMin >= 0
  ) {
    const lateCutoff = new Date(
      freshSession.startsAt.getTime() + freshSession.lateAfterMin * 60 * 1000,
    );
    if (now > lateCutoff) {
      recordStatus = SessionAttendanceStatus.LATE;
    }
  }

  const method = input.token ? AttendanceMethod.QR : AttendanceMethod.CODE;

  // 8. Insert idempotently (handle P2002 unique violation)
  try {
    const record = await db.attendanceRecord.create({
      data: {
        sessionId: session.id,
        userId: input.userId,
        enrollmentId: eligibility.enrollmentId,
        status: recordStatus,
        method,
        markedAt: now,
        deviceHash: input.deviceHash ?? null,
        ip: input.ip ?? null,
      },
    });

    await logScanAttempt({
      sessionId: session.id,
      userId: input.userId,
      result: ScanResult.OK,
      ip: input.ip,
      userAgent: input.userAgent,
    });

    return {
      ok: true,
      code: "OK" as const,
      status: record.status,
      markedAt: record.markedAt,
      message:
        record.status === SessionAttendanceStatus.LATE
          ? "Attendance marked (Late)!"
          : "Attendance marked successfully!",
    };
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      const existing = await db.attendanceRecord.findUnique({
        where: { sessionId_userId: { sessionId: session.id, userId: input.userId } },
        select: { markedAt: true, status: true },
      });

      await logScanAttempt({
        sessionId: session.id,
        userId: input.userId,
        result: ScanResult.DUPLICATE,
        ip: input.ip,
        userAgent: input.userAgent,
      });

      const hhmm = existing
        ? existing.markedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "";
      return {
        ok: true,
        duplicate: true,
        code: "DUPLICATE" as const,
        status: existing?.status ?? recordStatus,
        markedAt: existing?.markedAt ?? now,
        message: hhmm ? `Already marked at ${hhmm}.` : "Attendance already marked for this session.",
      };
    }
    throw err;
  }
}
