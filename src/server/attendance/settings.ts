import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";

export interface AttendanceSettings {
  attendanceEnabled: boolean;
  qrRefreshSec: number;
  qrGraceSec: number;
  lateAfterMin: number | null;
  lateCountsAsPresent: boolean;
  excludeApprovedLeaveFromTotal: boolean;
  instructorEditWindowHours: number;
  scanRateLimitPerMin: number;
  autoCloseAfterMin: number;
  instructorCanApproveLeave: boolean;
  // Optional safeguards (all OFF by default)
  requirePin: boolean;
  ipAllowlist: string[];
  oneDevicePerSession: boolean;
  requireGeolocation: boolean;
}

export const DEFAULT_ATTENDANCE_SETTINGS: AttendanceSettings = {
  attendanceEnabled: process.env.ATTENDANCE_ENABLED === "true",
  qrRefreshSec: 30,
  qrGraceSec: 5,
  lateAfterMin: null,
  lateCountsAsPresent: true,
  excludeApprovedLeaveFromTotal: true,
  instructorEditWindowHours: 48,
  scanRateLimitPerMin: 10,
  autoCloseAfterMin: 30,
  instructorCanApproveLeave: true,
  requirePin: false,
  ipAllowlist: [],
  oneDevicePerSession: false,
  requireGeolocation: false,
};

const SETTING_KEY = "attendance.config";

export async function getAttendanceSettings(): Promise<AttendanceSettings> {
  const row = await db.setting.findUnique({ where: { key: SETTING_KEY } });
  const envEnabled = process.env.ATTENDANCE_ENABLED === "true";

  if (!row || !row.value || typeof row.value !== "object") {
    return {
      ...DEFAULT_ATTENDANCE_SETTINGS,
      attendanceEnabled: envEnabled,
    };
  }

  const stored = row.value as Partial<AttendanceSettings>;
  return {
    ...DEFAULT_ATTENDANCE_SETTINGS,
    ...stored,
    attendanceEnabled:
      typeof stored.attendanceEnabled === "boolean"
        ? stored.attendanceEnabled
        : envEnabled,
    qrRefreshSec: clampNumber(stored.qrRefreshSec, 10, 120, 30),
    qrGraceSec: clampNumber(stored.qrGraceSec, 0, 30, 5),
    instructorEditWindowHours: clampNumber(stored.instructorEditWindowHours, 1, 720, 48),
    scanRateLimitPerMin: clampNumber(stored.scanRateLimitPerMin, 3, 60, 10),
    autoCloseAfterMin: clampNumber(stored.autoCloseAfterMin, 5, 240, 30),
    ipAllowlist: Array.isArray(stored.ipAllowlist) ? stored.ipAllowlist : [],
  };
}

export async function updateAttendanceSettings(
  actorId: string,
  patch: Partial<AttendanceSettings>,
): Promise<AttendanceSettings> {
  const current = await getAttendanceSettings();
  const next: AttendanceSettings = {
    ...current,
    ...patch,
    qrRefreshSec: clampNumber(patch.qrRefreshSec ?? current.qrRefreshSec, 10, 120, 30),
    qrGraceSec: clampNumber(patch.qrGraceSec ?? current.qrGraceSec, 0, 30, 5),
    instructorEditWindowHours: clampNumber(
      patch.instructorEditWindowHours ?? current.instructorEditWindowHours,
      1,
      720,
      48,
    ),
    scanRateLimitPerMin: clampNumber(
      patch.scanRateLimitPerMin ?? current.scanRateLimitPerMin,
      3,
      60,
      10,
    ),
    autoCloseAfterMin: clampNumber(
      patch.autoCloseAfterMin ?? current.autoCloseAfterMin,
      5,
      240,
      30,
    ),
  };

  await db.$transaction([
    db.setting.upsert({
      where: { key: SETTING_KEY },
      update: { value: next as unknown as Prisma.InputJsonValue },
      create: { key: SETTING_KEY, value: next as unknown as Prisma.InputJsonValue },
    }),
    db.auditLog.create({
      data: {
        actorId,
        action: "ATTENDANCE_SETTINGS_UPDATE",
        entityType: "Setting",
        entityId: SETTING_KEY,
        before: current as unknown as Prisma.InputJsonValue,
        after: next as unknown as Prisma.InputJsonValue,
      },
    }),
  ]);

  return next;
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== "number" || Number.isNaN(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}
