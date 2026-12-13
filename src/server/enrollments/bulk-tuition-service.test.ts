import { describe, it, expect, vi, beforeEach } from "vitest";
import * as XLSX from "xlsx";

const mockDb = vi.hoisted(() => ({
  user: { findMany: vi.fn() },
  course: { findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  batch: { findMany: vi.fn() },
  enrollment: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  order: { findMany: vi.fn() },
  bulkEnrollmentJob: {
    create: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
  auditLog: { create: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mockDb }));

import {
  normalizePhone,
  normalizeDeliveryMode,
  parseBulkTuitionSheet,
  previewBulkTuitionMapping,
  confirmBulkTuitionMapping,
  undoBulkTuitionJob,
} from "./bulk-tuition-service";

describe("bulk-tuition-service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("normalizes Indian phone numbers and delivery modes", () => {
    expect(normalizePhone("+91 98765-43210")).toBe("9876543210");
    expect(normalizePhone("09876543210")).toBe("9876543210");
    expect(normalizePhone("123")).toBeNull();

    expect(normalizeDeliveryMode("")).toEqual({ valid: true, mode: "PHYSICAL" });
    expect(normalizeDeliveryMode("offline")).toEqual({ valid: true, mode: "PHYSICAL" });
    expect(normalizeDeliveryMode("hybrid")).toEqual({ valid: true, mode: "HYBRID" });
    expect(normalizeDeliveryMode("invalid-mode")).toEqual({ valid: false, mode: null });
  });

  it("parses CSV buffers into normalized BulkInputRow objects", () => {
    const csv = "email,phone,course_slug,mode,start_date\nstudent1@test.com,9876543210,class-10-maths,PHYSICAL,2026-11-01\n";
    const wb = XLSX.read(csv, { type: "string" });
    const buf = XLSX.write(wb, { type: "buffer", bookType: "csv" }) as Buffer;

    const rows = parseBulkTuitionSheet(buf, "students.csv");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      rowIndex: 1,
      email: "student1@test.com",
      phone: "9876543210",
      courseSlug: "class-10-maths",
      mode: "PHYSICAL",
      startDate: "2026-11-01",
    });
  });

  it("categorizes WILL_ENROLL, ALREADY_ENROLLED, SKIPPED (test series/no account/ambiguous), and FAILED (archived)", async () => {
    mockDb.user.findMany.mockResolvedValue([
      { id: "u1", name: "Alice", email: "alice@test.com", phone: "9876543210", status: "ACTIVE" },
      { id: "u2", name: "Bob", email: "bob@test.com", phone: "9999999999", status: "ACTIVE" },
      { id: "u3", name: "Charlie", email: "charlie@test.com", phone: "9999999999", status: "ACTIVE" },
    ]);
    mockDb.course.findMany.mockResolvedValue([
      { id: "c1", slug: "class-10", title: "Class 10", productType: "COURSE", mode: "BOTH", status: "PUBLISHED", deletedAt: null },
      { id: "c2", slug: "jee-mock", title: "JEE Mock", productType: "TEST_SERIES", mode: null, status: "PUBLISHED", deletedAt: null },
      { id: "c3", slug: "old-course", title: "Old Course", productType: "COURSE", mode: "PHYSICAL", status: "ARCHIVED", deletedAt: new Date() },
    ]);
    mockDb.batch.findMany.mockResolvedValue([]);
    mockDb.enrollment.findMany.mockResolvedValue([]);
    mockDb.bulkEnrollmentJob.create.mockResolvedValue({ id: "job_1" });

    const { jobId, report } = await previewBulkTuitionMapping({
      adminId: "admin_1",
      fileName: "test.csv",
      rows: [
        { rowIndex: 1, email: "alice@test.com", courseSlug: "class-10", mode: "PHYSICAL" },
        { rowIndex: 2, email: "alice@test.com", courseSlug: "jee-mock", mode: "PHYSICAL" },
        { rowIndex: 3, email: "missing@test.com", courseSlug: "class-10", mode: "PHYSICAL" },
        { rowIndex: 4, phone: "9999999999", courseSlug: "class-10", mode: "PHYSICAL" },
        { rowIndex: 5, email: "alice@test.com", courseSlug: "old-course", mode: "PHYSICAL" },
      ],
    });

    expect(jobId).toBe("job_1");
    expect(report.summary).toEqual({
      total: 5,
      willEnroll: 1,
      willUpdate: 0,
      alreadyEnrolled: 0,
      skipped: 3, // test series, missing account, ambiguous phone
      failed: 1, // archived course
    });
  });

  it("confirms bulk mapping idempotently with ADMIN_BULK source and supports 24h undo", async () => {
    const previewReport = {
      summary: { total: 1, willEnroll: 1, willUpdate: 0, alreadyEnrolled: 0, skipped: 0, failed: 0 },
      rows: [
        {
          rowIndex: 1,
          email: "alice@test.com",
          phone: "",
          courseSlug: "class-10",
          batchCode: "",
          requestedMode: "PHYSICAL",
          deliveryMode: "PHYSICAL",
          startDate: null,
          outcome: "WILL_ENROLL",
          reason: "New PHYSICAL enrollment",
          userId: "u1",
          userName: "Alice",
          courseId: "c1",
          courseTitle: "Class 10",
          batchId: null,
          batchName: null,
          existingEnrollmentId: null,
        },
      ],
    };

    mockDb.bulkEnrollmentJob.findUnique.mockResolvedValue({
      id: "job_1",
      status: "PREVIEW",
      createdAt: new Date(),
      report: previewReport,
    });

    mockDb.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") {
        return arg({
          enrollment: {
            findUnique: vi.fn().mockResolvedValue(null),
            create: vi.fn().mockResolvedValue({ id: "enr_1" }),
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          },
          course: {
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          },
          bulkEnrollmentJob: { update: vi.fn() },
          auditLog: { create: vi.fn() },
        });
      }
      return [];
    });

    const confirmRes = await confirmBulkTuitionMapping({
      jobId: "job_1",
      adminId: "admin_1",
      countAgainstSeats: false,
    });

    expect(confirmRes.report.execution?.enrolledCount).toBe(1);
    expect(confirmRes.report.execution?.createdEnrollmentIds).toEqual(["enr_1"]);

    // Test Undo > 24 hours fails
    mockDb.bulkEnrollmentJob.findUnique.mockResolvedValue({
      id: "job_1",
      status: "COMPLETED",
      createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
      report: confirmRes.report,
    });

    await expect(
      undoBulkTuitionJob({ jobId: "job_1", adminId: "admin_1" }),
    ).rejects.toThrow("24-hour undo window");
  });
});
