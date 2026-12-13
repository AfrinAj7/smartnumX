import { describe, it, expect, vi, beforeEach } from "vitest";
import { Prisma } from "@prisma/client";

const mockDb = vi.hoisted(() => ({
  setting: { findUnique: vi.fn(), upsert: vi.fn() },
  classSession: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), create: vi.fn() },
  enrollment: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn() },
  course: { findUnique: vi.fn() },
  attendanceRecord: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), createMany: vi.fn(), upsert: vi.fn() },
  attendanceQrToken: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  attendanceScanAttempt: { count: vi.fn(), create: vi.fn() },
  attendanceAuditLog: { create: vi.fn() },
  leaveRequest: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  auditLog: { create: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mockDb }));

import { isAttendanceEligible } from "./eligibility";
import { closeAttendanceSession } from "./sessions";
import {
  computeAttendancePercentage,
  computeEffectiveAttendanceStatus,
} from "./reports";
import { verifyAndConsumeScan, hashSecret } from "./qr";
import { isDateCoveredByLeave } from "./leave";

describe("attendance backend foundation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.setting.findUnique.mockResolvedValue(null);
    mockDb.attendanceAuditLog.create.mockResolvedValue({});
    mockDb.attendanceScanAttempt.create.mockResolvedValue({});
  });

  describe("eligibility (isAttendanceEligible)", () => {
    it("allows ACTIVE PHYSICAL enrollment in a BOTH/PHYSICAL COURSE", async () => {
      mockDb.enrollment.findUnique.mockResolvedValue({
        id: "enr_1",
        userId: "u1",
        courseId: "c1",
        batchId: null,
        status: "ACTIVE",
        deliveryMode: "PHYSICAL",
        expiresAt: null,
        course: { id: "c1", productType: "COURSE", mode: "BOTH", deletedAt: null },
      });

      const res = await isAttendanceEligible("u1", { courseId: "c1" });
      expect(res.eligible).toBe(true);
      expect(res.enrollmentId).toBe("enr_1");
    });

    it("rejects TEST_SERIES, ONLINE-only, EXPIRED, REVOKED, and null deliveryMode", async () => {
      // 1. Test series
      mockDb.enrollment.findUnique.mockResolvedValueOnce({
        id: "enr_ts",
        status: "ACTIVE",
        deliveryMode: "PHYSICAL",
        expiresAt: null,
        course: { id: "c_ts", productType: "TEST_SERIES", mode: null, deletedAt: null },
      });
      expect((await isAttendanceEligible("u1", { courseId: "c_ts" })).eligible).toBe(false);

      // 2. Online-only enrollment in BOTH course
      mockDb.enrollment.findUnique.mockResolvedValueOnce({
        id: "enr_on",
        status: "ACTIVE",
        deliveryMode: "ONLINE",
        expiresAt: null,
        course: { id: "c1", productType: "COURSE", mode: "BOTH", deletedAt: null },
      });
      expect((await isAttendanceEligible("u1", { courseId: "c1" })).eligible).toBe(false);

      // 3. Expired enrollment
      mockDb.enrollment.findUnique.mockResolvedValueOnce({
        id: "enr_exp",
        status: "ACTIVE",
        deliveryMode: "HYBRID",
        expiresAt: new Date(Date.now() - 10000),
        course: { id: "c1", productType: "COURSE", mode: "PHYSICAL", deletedAt: null },
      });
      expect((await isAttendanceEligible("u1", { courseId: "c1" })).eligible).toBe(false);

      // 4. Revoked enrollment
      mockDb.enrollment.findUnique.mockResolvedValueOnce({
        id: "enr_rev",
        status: "REVOKED",
        deliveryMode: "PHYSICAL",
        expiresAt: null,
        course: { id: "c1", productType: "COURSE", mode: "PHYSICAL", deletedAt: null },
      });
      expect((await isAttendanceEligible("u1", { courseId: "c1" })).eligible).toBe(false);

      // 5. Missing deliveryMode (unmapped)
      mockDb.enrollment.findUnique.mockResolvedValueOnce({
        id: "enr_null",
        status: "ACTIVE",
        deliveryMode: null,
        expiresAt: null,
        course: { id: "c1", productType: "COURSE", mode: "BOTH", deletedAt: null },
      });
      expect((await isAttendanceEligible("u1", { courseId: "c1" })).eligible).toBe(false);
    });
  });

  describe("session close finalization", () => {
    it("creates ABSENT records only for eligible students without an existing record", async () => {
      const sessionStart = new Date("2026-11-27T10:00:00Z");
      mockDb.classSession.findUnique.mockResolvedValue({
        id: "sess_1",
        courseId: "c1",
        batchId: null,
        startsAt: sessionStart,
        attendanceStatus: "OPEN",
        batch: null,
      });

      const createManyMock = vi.fn().mockResolvedValue({ count: 1 });
      mockDb.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<number>) =>
        cb({
          classSession: { update: vi.fn() },
          attendanceQrToken: { updateMany: vi.fn() },
          enrollment: {
            findMany: vi.fn().mockResolvedValue([
              { id: "enr_1", userId: "u1" },
              { id: "enr_2", userId: "u2" },
            ]),
          },
          attendanceRecord: {
            findMany: vi.fn().mockResolvedValue([{ userId: "u1" }]),
            createMany: createManyMock,
          },
        }),
      );

      const res = await closeAttendanceSession(
        { id: "admin_1", role: "SUPER_ADMIN" },
        "sess_1",
      );

      expect(res.finalizedAbsentCount).toBe(1);
      expect(createManyMock).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            sessionId: "sess_1",
            userId: "u2",
            enrollmentId: "enr_2",
            status: "ABSENT",
            method: "AUTO_FINALIZE",
          }),
        ],
        skipDuplicates: true,
      });
    });
  });

  describe("leave effective status & percentage formula", () => {
    it("computes LEAVE_APPROVED without overwriting ABSENT and excludes approved leave from denominator", () => {
      expect(computeEffectiveAttendanceStatus("ABSENT", true)).toBe("LEAVE_APPROVED");
      expect(computeEffectiveAttendanceStatus("PRESENT", true)).toBe("PRESENT");
      expect(computeEffectiveAttendanceStatus("ABSENT", false)).toBe("ABSENT");

      const covered = isDateCoveredByLeave(
        new Date("2026-11-27T11:00:00Z"),
        [
          {
            courseId: "c1",
            fromDate: new Date("2026-11-26"),
            toDate: new Date("2026-11-28"),
          },
        ],
        "c1",
      );
      expect(covered).toBe(true);

      const pctRes = computeAttendancePercentage({
        present: 7,
        late: 1,
        totalFinalized: 10,
        approvedLeaveCount: 2,
        lateCountsAsPresent: true,
        excludeApprovedLeaveFromTotal: true,
      });
      // (7 + 1) / (10 - 2) = 8 / 8 = 100%
      expect(pctRes).toEqual({ pct: 100, numerator: 8, denominator: 8 });
    });
  });

  describe("QR scan verification & idempotency", () => {
    it("handles P2002 duplicate scan idempotently with friendly message", async () => {
      const now = new Date();
      mockDb.attendanceScanAttempt.count.mockResolvedValue(0);
      mockDb.attendanceQrToken.findUnique.mockResolvedValue({
        id: "tok_1",
        sessionId: "sess_1",
        tokenHash: hashSecret("valid-token"),
        expiresAt: new Date(now.getTime() + 20000),
        revokedAt: null,
        session: { id: "sess_1" },
      });
      mockDb.classSession.findUnique.mockResolvedValue({
        id: "sess_1",
        courseId: "c1",
        batchId: null,
        attendanceStatus: "OPEN",
        startsAt: new Date(now.getTime() - 60000),
        endsAt: new Date(now.getTime() + 3600000),
        qrGraceSec: 5,
        lateAfterMin: null,
        batch: null,
      });
      mockDb.enrollment.findUnique.mockResolvedValue({
        id: "enr_1",
        userId: "u1",
        courseId: "c1",
        batchId: null,
        status: "ACTIVE",
        deliveryMode: "PHYSICAL",
        expiresAt: null,
        course: { id: "c1", productType: "COURSE", mode: "BOTH", deletedAt: null },
      });

      const p2002 = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
        code: "P2002",
        clientVersion: "6.16.2",
      });
      mockDb.attendanceRecord.create.mockRejectedValue(p2002);
      mockDb.attendanceRecord.findUnique.mockResolvedValue({
        markedAt: now,
        status: "PRESENT",
      });

      const res = await verifyAndConsumeScan({
        userId: "u1",
        token: "valid-token",
      });

      expect(res.ok).toBe(true);
      expect(res.code).toBe("DUPLICATE");
      expect(res.message).toContain("Already marked at");
    });
  });
});
