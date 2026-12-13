import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { getOrMintActiveQrToken } from "@/server/attendance/qr";

function resolveBaseUrl(request: Request): string {
  const envUrl = process.env.APP_URL || process.env.NEXTAUTH_URL;
  if (envUrl && !envUrl.includes("localhost")) {
    return envUrl.replace(/\/+$/, "");
  }
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])) {
    return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const [minted, classSession] = await Promise.all([
      getOrMintActiveQrToken({ id: session.user.id, role: session.user.role }, id),
      db.classSession.findUnique({
        where: { id },
        select: {
          title: true,
          startsAt: true,
          endsAt: true,
          attendanceStatus: true,
          course: { select: { title: true } },
        },
      }),
    ]);

    const baseUrl = resolveBaseUrl(request);
    const qrUrl = `${baseUrl}/attendance/scan?t=${encodeURIComponent(minted.token)}`;

    return NextResponse.json({
      data: {
        qrUrl,
        code: minted.code,
        expiresAt: minted.expiresAt.toISOString(),
        refreshSec: minted.refreshSec,
        sessionTitle: classSession?.title ?? "Class Session",
        courseTitle: classSession?.course?.title ?? "Tuition Course",
        startsAt: classSession?.startsAt?.toISOString() ?? null,
        endsAt: classSession?.endsAt?.toISOString() ?? null,
        attendanceStatus: classSession?.attendanceStatus ?? "OPEN",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to issue QR token.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
