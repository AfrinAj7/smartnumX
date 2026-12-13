import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";

export interface LogAttendanceAuditInput {
  actorId: string;
  action: string;
  sessionId?: string | null;
  attendanceSessionId?: string | null;
  recordId?: string | null;
  userId?: string | null;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
}

export async function logAttendanceAudit(input: LogAttendanceAuditInput) {
  return db.attendanceAuditLog.create({
    data: {
      actorId: input.actorId,
      action: input.action,
      sessionId: input.sessionId ?? null,
      attendanceSessionId: input.attendanceSessionId ?? null,
      recordId: input.recordId ?? null,
      userId: input.userId ?? null,
      before:
        input.before !== undefined
          ? (input.before as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      after:
        input.after !== undefined
          ? (input.after as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      reason: input.reason ?? null,
    },
  });
}
