import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/rbac";
import {
  DeliveryMode,
  EnrollmentSource,
  EnrollmentStatus,
  Prisma,
  ProductType,
} from "@prisma/client";
import { assertCanManageSessionCourse } from "./sessions";
import { logAttendanceAudit } from "./audit";

export function normalizeRosterEmail(raw: string): string {
  // Always lowercase & trim; never strip dots or +tags
  return raw.trim().toLowerCase();
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidRosterEmail(emailLower: string): boolean {
  return EMAIL_REGEX.test(emailLower);
}

export function formatStudentCode(seqNum: number, date = new Date()): string {
  const yy = String(date.getFullYear()).slice(-2);
  return `SNX${yy}-${String(seqNum).padStart(4, "0")}`;
}

export async function generateNextStudentCode(
  tx: Prisma.TransactionClient,
): Promise<string> {
  // Ensure sequence exists (idempotent), then allocate next value inside the same transaction
  await tx.$executeRawUnsafe(
    `CREATE SEQUENCE IF NOT EXISTS student_code_seq START 1`,
  );
  const rows = await tx.$queryRawUnsafe<Array<{ val: bigint | number }>>(
    `SELECT nextval('student_code_seq') AS val`,
  );
  const seq = Number(rows[0]?.val ?? 1);
  return formatStudentCode(seq);
}

export interface RosterInputRow {
  rowIndex: number;
  name: string;
  email: string;
}

export function parseRosterSheet(buffer: Buffer, fileName: string): RosterInputRow[] {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) {
    throw new Error(`No worksheet found in "${fileName}".`);
  }
  const sheet = workbook.Sheets[firstSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  if (rawRows.length === 0) {
    throw new Error("The uploaded file contains no rows.");
  }

  return rawRows.map((raw, idx) => {
    const norm: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      norm[k.trim().toLowerCase().replace(/[\s-]+/g, "_")] = String(v ?? "").trim();
    }
    return {
      rowIndex: idx + 1,
      name: norm.name || norm.student_name || norm.full_name || "",
      email: norm.email || norm.student_email || norm.email_address || "",
    };
  });
}

export function parsePastedRosterText(text: string): RosterInputRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((line, idx) => {
    const parts = line.split(/[,\t;]+/).map((p) => p.trim());
    if (parts.length >= 2) {
      // Support either "Name, email" or "email, Name"
      const firstIsEmail = parts[0].includes("@");
      return {
        rowIndex: idx + 1,
        name: firstIsEmail ? parts[1] : parts[0],
        email: firstIsEmail ? parts[0] : parts[1],
      };
    }
    const email = parts[0] || "";
    const fallbackName = email.includes("@") ? email.split("@")[0] : "";
    return {
      rowIndex: idx + 1,
      name: fallbackName,
      email,
    };
  });
}

export type RosterPreviewStatus =
  | "LINKED_NOW"
  | "PENDING_SIGNUP"
  | "ALREADY_IN_CLASS"
  | "INVALID_EMAIL"
  | "DUPLICATE_IN_FILE";

export interface RosterPreviewRow {
  rowIndex: number;
  name: string;
  emailLower: string;
  status: RosterPreviewStatus;
  reason: string;
  userId: string | null;
  existingIdentityId: string | null;
}

export async function previewAddStudents(
  actor: Actor,
  courseId: string,
  rows: RosterInputRow[],
) {
  await assertCanManageSessionCourse(actor, courseId);

  const course = await db.course.findFirst({
    where: { id: courseId, productType: ProductType.COURSE, deletedAt: null },
    select: { id: true, title: true },
  });
  if (!course) throw new Error("Course/batch not found.");

  const seenEmails = new Set<string>();
  const validEmails: string[] = [];

  for (const r of rows) {
    const emailLower = normalizeRosterEmail(r.email);
    if (isValidRosterEmail(emailLower) && !seenEmails.has(emailLower)) {
      seenEmails.add(emailLower);
      validEmails.push(emailLower);
    }
  }

  const [existingUsers, existingIdentities, existingRoster] = await Promise.all([
    validEmails.length
      ? db.user.findMany({
          where: {
            email: { in: validEmails },
            deletedAt: null,
            status: "ACTIVE",
            emailVerified: { not: null },
          },
          select: { id: true, email: true, name: true },
        })
      : [],
    validEmails.length
      ? db.studentIdentity.findMany({
          where: { emailLower: { in: validEmails } },
          select: { id: true, emailLower: true, userId: true },
        })
      : [],
    validEmails.length
      ? db.batchStudent.findMany({
          where: {
            courseId,
            status: "ACTIVE",
            identity: { emailLower: { in: validEmails } },
          },
          include: { identity: { select: { emailLower: true } } },
        })
      : [],
  ]);

  const verifiedUserByEmail = new Map(
    existingUsers.map((u) => [u.email.toLowerCase(), u]),
  );
  const identityByEmail = new Map(
    existingIdentities.map((i) => [i.emailLower, i]),
  );
  const activeInClass = new Set(
    existingRoster.map((r) => r.identity.emailLower),
  );

  const fileSeen = new Set<string>();
  const previewRows: RosterPreviewRow[] = [];

  for (const r of rows) {
    const emailLower = normalizeRosterEmail(r.email);
    const name = r.name.trim() || (emailLower.includes("@") ? emailLower.split("@")[0] : "Student");

    if (!isValidRosterEmail(emailLower)) {
      previewRows.push({
        rowIndex: r.rowIndex,
        name,
        emailLower,
        status: "INVALID_EMAIL",
        reason: "Invalid email format",
        userId: null,
        existingIdentityId: null,
      });
      continue;
    }

    if (fileSeen.has(emailLower)) {
      previewRows.push({
        rowIndex: r.rowIndex,
        name,
        emailLower,
        status: "DUPLICATE_IN_FILE",
        reason: "Duplicate email in this list",
        userId: null,
        existingIdentityId: null,
      });
      continue;
    }
    fileSeen.add(emailLower);

    const existingId = identityByEmail.get(emailLower);
    if (activeInClass.has(emailLower)) {
      previewRows.push({
        rowIndex: r.rowIndex,
        name,
        emailLower,
        status: "ALREADY_IN_CLASS",
        reason: "Already active in this class",
        userId: existingId?.userId ?? null,
        existingIdentityId: existingId?.id ?? null,
      });
      continue;
    }

    const verifiedUser = verifiedUserByEmail.get(emailLower);
    if (verifiedUser) {
      previewRows.push({
        rowIndex: r.rowIndex,
        name,
        emailLower,
        status: "LINKED_NOW",
        reason: "Verified SmartNum account found — will link & enroll",
        userId: verifiedUser.id,
        existingIdentityId: existingId?.id ?? null,
      });
    } else {
      previewRows.push({
        rowIndex: r.rowIndex,
        name,
        emailLower,
        status: "PENDING_SIGNUP",
        reason: "Not signed up/verified yet — can still be marked",
        userId: null,
        existingIdentityId: existingId?.id ?? null,
      });
    }
  }

  return {
    summary: {
      total: previewRows.length,
      linkedNow: previewRows.filter((r) => r.status === "LINKED_NOW").length,
      pendingSignup: previewRows.filter((r) => r.status === "PENDING_SIGNUP").length,
      alreadyInClass: previewRows.filter((r) => r.status === "ALREADY_IN_CLASS").length,
      invalidEmail: previewRows.filter((r) => r.status === "INVALID_EMAIL").length,
      duplicateInFile: previewRows.filter((r) => r.status === "DUPLICATE_IN_FILE").length,
    },
    rows: previewRows,
  };
}

export async function confirmAddStudents(
  actor: Actor,
  courseId: string,
  rows: RosterInputRow[],
  options?: { remark?: string; countAgainstSeats?: boolean },
) {
  const preview = await previewAddStudents(actor, courseId, rows);
  const actionable = preview.rows.filter(
    (r) => r.status === "LINKED_NOW" || r.status === "PENDING_SIGNUP",
  );

  if (actionable.length === 0) {
    return { addedCount: 0, linkedCount: 0, preview };
  }

  const countAgainstSeats = options?.countAgainstSeats ?? false;
  const remark = options?.remark?.trim() || "Added to class roster";

  let addedCount = 0;
  let linkedCount = 0;

  await db.$transaction(async (tx) => {
    const now = new Date();

    for (const row of actionable) {
      let identity = await tx.studentIdentity.findUnique({
        where: { emailLower: row.emailLower },
      });

      if (!identity) {
        const studentCode = await generateNextStudentCode(tx);
        identity = await tx.studentIdentity.create({
          data: {
            emailLower: row.emailLower,
            studentCode,
            name: row.name,
            userId: row.userId,
            linkedAt: row.userId ? now : null,
          },
        });
      } else if (row.userId && !identity.userId) {
        identity = await tx.studentIdentity.update({
          where: { id: identity.id },
          data: { userId: row.userId, linkedAt: now },
        });
      }

      await tx.batchStudent.upsert({
        where: {
          courseId_identityId: { courseId, identityId: identity.id },
        },
        update: {
          status: "ACTIVE",
          addedById: actor.id,
          addedRemark: remark,
          removedById: null,
          removedRemark: null,
          removedAt: null,
        },
        create: {
          courseId,
          identityId: identity.id,
          status: "ACTIVE",
          addedById: actor.id,
          addedRemark: remark,
        },
      });
      addedCount += 1;

      if (row.userId) {
        const existingEnr = await tx.enrollment.findUnique({
          where: {
            userId_courseId: { userId: row.userId, courseId },
          },
        });
        if (!existingEnr) {
          await tx.enrollment.create({
            data: {
              userId: row.userId,
              courseId,
              source: EnrollmentSource.ADMIN_ROSTER,
              deliveryMode: DeliveryMode.PHYSICAL,
              status: EnrollmentStatus.ACTIVE,
              createdById: actor.id,
              startedAt: now,
            },
          });
          if (countAgainstSeats) {
            await tx.course.updateMany({
              where: { id: courseId, seatsLeft: { gt: 0 } },
              data: { seatsLeft: { decrement: 1 } },
            });
          }
        } else if (existingEnr.status !== EnrollmentStatus.ACTIVE || !existingEnr.deliveryMode) {
          await tx.enrollment.update({
            where: { id: existingEnr.id },
            data: {
              status: EnrollmentStatus.ACTIVE,
              deliveryMode: existingEnr.deliveryMode ?? DeliveryMode.PHYSICAL,
            },
          });
        }
        linkedCount += 1;
      }
    }
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: "ROSTER_ADD",
    after: { courseId, addedCount, linkedCount },
    reason: remark,
  });

  return { addedCount, linkedCount, preview };
}

/**
 * Idempotent auto-mapping called when a user verifies their email (OTP or link)
 * or when an admin runs "Match existing accounts" / "Re-run matching".
 */
export async function linkVerifiedUserToRoster(userId: string, email: string) {
  const emailLower = normalizeRosterEmail(email);
  const identity = await db.studentIdentity.findUnique({
    where: { emailLower },
    include: {
      rosterEntries: {
        where: { status: "ACTIVE" },
        select: { courseId: true },
      },
    },
  });

  if (!identity) return { linked: false, enrollmentsCreated: 0 };

  const now = new Date();
  let enrollmentsCreated = 0;

  await db.$transaction(async (tx) => {
    if (!identity.userId) {
      await tx.studentIdentity.update({
        where: { id: identity.id },
        data: { userId, linkedAt: now },
      });
    }

    for (const entry of identity.rosterEntries) {
      const existing = await tx.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId: entry.courseId } },
      });

      if (!existing) {
        await tx.enrollment.create({
          data: {
            userId,
            courseId: entry.courseId,
            source: EnrollmentSource.ADMIN_ROSTER,
            deliveryMode: DeliveryMode.PHYSICAL,
            status: EnrollmentStatus.ACTIVE,
            startedAt: now,
          },
        });
        enrollmentsCreated += 1;
      } else if (
        existing.status === EnrollmentStatus.ACTIVE &&
        !existing.deliveryMode
      ) {
        await tx.enrollment.update({
          where: { id: existing.id },
          data: { deliveryMode: DeliveryMode.PHYSICAL },
        });
      }
    }
  });

  return { linked: true, enrollmentsCreated };
}

export async function matchExistingAccounts(
  actor: Actor,
  options: { courseId?: string; dryRun: boolean },
) {
  if (options.courseId) {
    await assertCanManageSessionCourse(actor, options.courseId);
  } else if (actor.role !== "SUPER_ADMIN") {
    throw new Error("Super Admin permission required for global matching.");
  }

  const unlinked = await db.studentIdentity.findMany({
    where: {
      userId: null,
      ...(options.courseId
        ? { rosterEntries: { some: { courseId: options.courseId, status: "ACTIVE" } } }
        : {}),
    },
    select: { id: true, emailLower: true, name: true, studentCode: true },
  });

  if (unlinked.length === 0) {
    return { matchedCount: 0, enrollmentsCreated: 0, candidates: [] };
  }

  const emails = unlinked.map((u) => u.emailLower);
  const verifiedUsers = await db.user.findMany({
    where: {
      email: { in: emails },
      deletedAt: null,
      status: "ACTIVE",
      emailVerified: { not: null },
    },
    select: { id: true, email: true, name: true },
  });
  const userByEmail = new Map(
    verifiedUsers.map((u) => [u.email.toLowerCase(), u]),
  );

  const candidates = unlinked
    .filter((idn) => userByEmail.has(idn.emailLower))
    .map((idn) => ({
      identityId: idn.id,
      studentCode: idn.studentCode,
      name: idn.name,
      emailLower: idn.emailLower,
      userId: userByEmail.get(idn.emailLower)!.id,
    }));

  if (options.dryRun || candidates.length === 0) {
    return {
      matchedCount: candidates.length,
      enrollmentsCreated: 0,
      candidates,
    };
  }

  let enrollmentsCreated = 0;
  for (const c of candidates) {
    const res = await linkVerifiedUserToRoster(c.userId, c.emailLower);
    enrollmentsCreated += res.enrollmentsCreated;
  }

  await logAttendanceAudit({
    actorId: actor.id,
    action: "ROSTER_MATCH_EXISTING",
    after: {
      courseId: options.courseId ?? "ALL",
      matchedCount: candidates.length,
      enrollmentsCreated,
    },
  });

  return {
    matchedCount: candidates.length,
    enrollmentsCreated,
    candidates,
  };
}

export async function removeStudentFromRoster(
  actor: Actor,
  input: {
    courseId: string;
    identityId: string;
    remark: string;
    endEnrollmentOnRemove?: boolean;
  },
) {
  await assertCanManageSessionCourse(actor, input.courseId);
  const remark = input.remark.trim();
  if (remark.length < 3) {
    throw new Error("A remark (at least 3 characters) is required to remove a student.");
  }

  const entry = await db.batchStudent.findUnique({
    where: {
      courseId_identityId: {
        courseId: input.courseId,
        identityId: input.identityId,
      },
    },
    include: { identity: { select: { userId: true, studentCode: true, name: true } } },
  });
  if (!entry || entry.status === "REMOVED") {
    throw new Error("Active roster entry not found.");
  }

  const endEnrollment = input.endEnrollmentOnRemove ?? false;
  const now = new Date();

  await db.$transaction(async (tx) => {
    await tx.batchStudent.update({
      where: { id: entry.id },
      data: {
        status: "REMOVED",
        removedById: actor.id,
        removedRemark: remark,
        removedAt: now,
        endEnrollmentOnRemove: endEnrollment,
      },
    });

    if (endEnrollment && entry.identity.userId) {
      await tx.enrollment.updateMany({
        where: {
          userId: entry.identity.userId,
          courseId: input.courseId,
          status: EnrollmentStatus.ACTIVE,
        },
        data: { status: EnrollmentStatus.REVOKED },
      });
    }
  });

  await logAttendanceAudit({
    actorId: actor.id,
    action: "ROSTER_REMOVE",
    userId: entry.identity.userId,
    before: { status: "ACTIVE", courseId: input.courseId },
    after: { status: "REMOVED", endEnrollmentOnRemove: endEnrollment },
    reason: remark,
  });

  return { success: true };
}

export async function listCourseRoster(
  actor: Actor,
  courseId: string,
  search?: string,
) {
  await assertCanManageSessionCourse(actor, courseId);

  const [course, entries] = await Promise.all([
    db.course.findUnique({
      where: { id: courseId },
      select: { id: true, title: true, targetClass: true, slug: true },
    }),
    db.batchStudent.findMany({
      where: { courseId },
      include: {
        identity: {
          select: {
            id: true,
            studentCode: true,
            name: true,
            emailLower: true,
            userId: true,
            linkedAt: true,
          },
        },
      },
      orderBy: [{ status: "asc" }, { identity: { studentCode: "asc" } }],
    }),
  ]);

  if (!course) throw new Error("Course/batch not found.");

  const q = search?.trim().toLowerCase() || "";
  const filtered = entries.filter((e) => {
    if (!q) return true;
    return (
      e.identity.name.toLowerCase().includes(q) ||
      e.identity.emailLower.includes(q) ||
      e.identity.studentCode.toLowerCase().includes(q)
    );
  });

  return {
    course,
    students: filtered.map((e) => ({
      rosterId: e.id,
      identityId: e.identity.id,
      studentCode: e.identity.studentCode,
      name: e.identity.name,
      emailLower: e.identity.emailLower,
      linked: Boolean(e.identity.userId),
      linkedAt: e.identity.linkedAt,
      status: e.status,
      addedRemark: e.addedRemark,
      removedRemark: e.removedRemark,
      removedAt: e.removedAt,
    })),
  };
}
