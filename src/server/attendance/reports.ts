import { SessionAttendanceStatus } from "@prisma/client";

export type EffectiveAttendanceStatus =
  | "PRESENT"
  | "LATE"
  | "ABSENT"
  | "LEAVE_APPROVED";

/**
 * Approved leave never overwrites AttendanceRecord.
 * Effective status is computed at display/report time:
 * ABSENT + approved leave covering that date = LEAVE_APPROVED.
 */
export function computeEffectiveAttendanceStatus(
  recordStatus: SessionAttendanceStatus,
  hasApprovedLeave: boolean,
): EffectiveAttendanceStatus {
  if (recordStatus === SessionAttendanceStatus.ABSENT && hasApprovedLeave) {
    return "LEAVE_APPROVED";
  }
  return recordStatus;
}

export interface PercentageInput {
  present: number;
  late: number;
  totalFinalized: number;
  approvedLeaveCount: number;
  lateCountsAsPresent?: boolean;
  excludeApprovedLeaveFromTotal?: boolean;
}

export function computeAttendancePercentage(input: PercentageInput) {
  const lateCountsAsPresent = input.lateCountsAsPresent ?? true;
  const excludeApprovedLeave = input.excludeApprovedLeaveFromTotal ?? true;

  const numerator = input.present + (lateCountsAsPresent ? input.late : 0);
  const denominator = excludeApprovedLeave
    ? Math.max(0, input.totalFinalized - input.approvedLeaveCount)
    : input.totalFinalized;

  const pct = denominator > 0 ? Math.round((numerator / denominator) * 1000) / 10 : 100;

  return {
    pct,
    numerator,
    denominator,
  };
}
