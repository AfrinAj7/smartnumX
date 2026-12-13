-- Phase 16C/16D additive migration: link AttendanceAuditLog to AttendanceSession
-- Non-destructive: adds nullable column, index, and foreign key only.

ALTER TABLE "AttendanceAuditLog"
  ADD COLUMN IF NOT EXISTS "attendanceSessionId" TEXT;

CREATE INDEX IF NOT EXISTS "AttendanceAuditLog_attendanceSessionId_at_idx"
  ON "AttendanceAuditLog"("attendanceSessionId", "at");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'AttendanceAuditLog_attendanceSessionId_fkey'
  ) THEN
    ALTER TABLE "AttendanceAuditLog"
      ADD CONSTRAINT "AttendanceAuditLog_attendanceSessionId_fkey"
      FOREIGN KEY ("attendanceSessionId")
      REFERENCES "AttendanceSession"("id")
      ON DELETE SET NULL
      ON UPDATE CASCADE;
  END IF;
END $$;
