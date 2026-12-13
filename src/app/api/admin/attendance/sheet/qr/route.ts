import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { assertCanManageSessionCourse } from "@/server/attendance/sessions";

function resolveBaseUrl(request: Request): string {
  const envUrl = process.env.APP_URL || process.env.NEXTAUTH_URL;
  if (envUrl && !envUrl.includes("localhost")) {
    return envUrl.replace(/\/+$/, "");
  }
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

const displayTokenCache = new Map<
  string,
  { tokenId: string; token: string; code: string; expiresAt: Date }
>();

function hashSecret(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])) {
      return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get("sessionId");
    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required." }, { status: 400 });
    }

    const attendanceSession = await db.attendanceSession.findUnique({
      where: { id: sessionId },
      include: {
        course: { select: { id: true, title: true, targetClass: true, instructorId: true } },
      },
    });

    if (!attendanceSession) {
      return NextResponse.json({ error: "Attendance session not found." }, { status: 404 });
    }

    const actor = { id: session.user.id, userId: session.user.id, role: session.user.role };
    await assertCanManageSessionCourse(actor, attendanceSession.courseId);

    const now = new Date();
    const refreshSec = 30;
    const minValidUntil = new Date(now.getTime() + 3000);

    const cached = displayTokenCache.get(sessionId);
    if (cached && cached.expiresAt > minValidUntil) {
      const dbToken = await db.attendanceQrToken.findUnique({
        where: { id: cached.tokenId },
        select: { revokedAt: true },
      });
      if (dbToken && !dbToken.revokedAt) {
        const baseUrl = resolveBaseUrl(req);
        const qrUrl = `${baseUrl}/attendance/scan?t=${encodeURIComponent(cached.token)}&asid=${encodeURIComponent(sessionId)}`;
        return NextResponse.json({
          data: {
            qrUrl,
            code: cached.code,
            expiresAt: cached.expiresAt.toISOString(),
            refreshSec,
            courseTitle: attendanceSession.course.title,
            targetClass: attendanceSession.course.targetClass || "10",
            startsAt: attendanceSession.startsAt.toISOString(),
            status: attendanceSession.status,
          },
        });
      }
    }

    const rawToken = randomBytes(24).toString("base64url");
    const rawCode = String(randomInt(100000, 1000000));
    const expiresAt = new Date(now.getTime() + refreshSec * 1000);

    const minted = await db.$transaction(async (tx) => {
      await tx.attendanceQrToken.updateMany({
        where: { attendanceSessionId: sessionId, revokedAt: null },
        data: { revokedAt: now },
      });

      return tx.attendanceQrToken.create({
        data: {
          attendanceSessionId: sessionId,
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

    const baseUrl = resolveBaseUrl(req);
    const qrUrl = `${baseUrl}/attendance/scan?t=${encodeURIComponent(rawToken)}&asid=${encodeURIComponent(sessionId)}`;

    return NextResponse.json({
      data: {
        qrUrl,
        code: rawCode,
        expiresAt: expiresAt.toISOString(),
        refreshSec,
        courseTitle: attendanceSession.course.title,
        targetClass: attendanceSession.course.targetClass || "10",
        startsAt: attendanceSession.startsAt.toISOString(),
        status: attendanceSession.status,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
