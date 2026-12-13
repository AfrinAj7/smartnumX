import { describe, it, expect, vi, beforeEach } from "vitest";

const mockDb = vi.hoisted(() => ({
  course: { findFirst: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
  user: { findMany: vi.fn() },
  studentIdentity: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
  batchStudent: { findMany: vi.fn(), findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn() },
  enrollment: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  attendanceAuditLog: { create: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mockDb }));

import {
  formatStudentCode,
  normalizeRosterEmail,
  parsePastedRosterText,
  previewAddStudents,
  linkVerifiedUserToRoster,
  removeStudentFromRoster,
} from "./roster-service";

describe("roster-service (Phase 16B)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.attendanceAuditLog.create.mockResolvedValue({});
  });

  it("formats Student IDs starting from SNX26-0001 and lowercases emails without stripping dots or +tags", () => {
    expect(formatStudentCode(1, new Date("2026-12-01"))).toBe("SNX26-0001");
    expect(formatStudentCode(42, new Date("2026-12-01"))).toBe("SNX26-0042");

    expect(normalizeRosterEmail("  Agus.Pratama+1@SCHOOL.EDU  ")).toBe("agus.pratama+1@school.edu");
  });

  it("parses pasted lines into roster input rows", () => {
    const rows = parsePastedRosterText("Agus Pratama, AGUS@TEST.COM\nangga@test.com, Angga");
    expect(rows).toEqual([
      { rowIndex: 1, name: "Agus Pratama", email: "AGUS@TEST.COM" },
      { rowIndex: 2, name: "Angga", email: "angga@test.com" },
    ]);
  });

  it("previews LINKED_NOW, PENDING_SIGNUP, ALREADY_IN_CLASS, INVALID_EMAIL, and DUPLICATE_IN_FILE", async () => {
    mockDb.course.findFirst.mockResolvedValue({ id: "c1", title: "Class 12 CBSE" });
    mockDb.user.findMany.mockResolvedValue([
      { id: "u1", email: "verified@test.com", name: "Verified" },
    ]);
    mockDb.studentIdentity.findMany.mockResolvedValue([
      { id: "id_existing", emailLower: "already@test.com", userId: null },
    ]);
    mockDb.batchStudent.findMany.mockResolvedValue([
      { identity: { emailLower: "already@test.com" } },
    ]);

    const res = await previewAddStudents(
      { id: "admin1", role: "SUPER_ADMIN" },
      "c1",
      [
        { rowIndex: 1, name: "Verified", email: "VERIFIED@test.com" },
        { rowIndex: 2, name: "Pending", email: "pending@test.com" },
        { rowIndex: 3, name: "Dup", email: "pending@test.com" },
        { rowIndex: 4, name: "Already", email: "already@test.com" },
        { rowIndex: 5, name: "Bad", email: "not-an-email" },
      ],
    );

    expect(res.summary).toEqual({
      total: 5,
      linkedNow: 1,
      pendingSignup: 1,
      alreadyInClass: 1,
      invalidEmail: 1,
      duplicateInFile: 1,
    });
  });

  it("auto-links a verified user to all active BatchStudent courses idempotently", async () => {
    mockDb.studentIdentity.findUnique.mockResolvedValue({
      id: "id_1",
      emailLower: "bintang@test.com",
      userId: null,
      rosterEntries: [{ courseId: "c1" }, { courseId: "c2" }],
    });

    const createEnr = vi.fn().mockResolvedValue({});
    const updateIdentity = vi.fn().mockResolvedValue({});

    mockDb.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<void>) =>
      cb({
        studentIdentity: { update: updateIdentity },
        enrollment: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: createEnr,
        },
      }),
    );

    const res = await linkVerifiedUserToRoster("u_new", "BINTANG@TEST.COM");
    expect(res).toEqual({ linked: true, enrollmentsCreated: 2 });
    expect(updateIdentity).toHaveBeenCalledTimes(1);
    expect(createEnr).toHaveBeenCalledTimes(2);
  });

  it("soft-removes student with mandatory remark and optional enrollment revocation", async () => {
    mockDb.batchStudent.findUnique.mockResolvedValue({
      id: "bs_1",
      status: "ACTIVE",
      identity: { userId: "u1", studentCode: "SNX26-0001", name: "Agus" },
    });

    const updateBs = vi.fn().mockResolvedValue({});
    const updateEnr = vi.fn().mockResolvedValue({});
    mockDb.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<void>) =>
      cb({
        batchStudent: { update: updateBs },
        enrollment: { updateMany: updateEnr },
      }),
    );

    await expect(
      removeStudentFromRoster(
        { id: "admin1", role: "SUPER_ADMIN" },
        { courseId: "c1", identityId: "id_1", remark: "Left batch", endEnrollmentOnRemove: true },
      ),
    ).resolves.toEqual({ success: true });

    expect(updateBs).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "REMOVED", removedRemark: "Left batch" }),
      }),
    );
    expect(updateEnr).toHaveBeenCalledTimes(1);
  });
});
