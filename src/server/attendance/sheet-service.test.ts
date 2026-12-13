import { describe, it, expect } from "vitest";
import {
  formatStudentCode,
  normalizeRosterEmail,
} from "./roster-service";
import {
  normalizeSessionStartsAt,
} from "./sheet-service";

describe("Phase 16C - One-Screen Attendance Sheet Service", () => {
  it("normalizes date to minute precision (strips seconds and milliseconds)", () => {
    const raw = "2026-11-20T17:35:42.123Z";
    const normalized = normalizeSessionStartsAt(raw);
    expect(normalized.getSeconds()).toBe(0);
    expect(normalized.getMilliseconds()).toBe(0);
  });

  it("throws on invalid date string", () => {
    expect(() => normalizeSessionStartsAt("invalid-date")).toThrow(
      "Invalid session date/time",
    );
  });

  it("formats student code as SNX26-XXXX", () => {
    const d = new Date("2026-05-15");
    expect(formatStudentCode(1, d)).toBe("SNX26-0001");
    expect(formatStudentCode(42, d)).toBe("SNX26-0042");
    expect(formatStudentCode(9999, d)).toBe("SNX26-9999");
  });

  it("normalizes email to lower case and trims without stripping dots or tags", () => {
    expect(normalizeRosterEmail("  USER.NAME+TEST@Example.COM  ")).toBe(
      "user.name+test@example.com",
    );
  });
});
