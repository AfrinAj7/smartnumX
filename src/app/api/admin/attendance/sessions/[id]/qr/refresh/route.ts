import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { refreshQrToken } from "@/server/attendance/qr";

function resolveBaseUrl(request: Request): string {
  const envUrl = process.env.APP_URL || process.env.NEXTAUTH_URL;
  if (envUrl && !envUrl.includes("localhost")) {
    return envUrl.replace(/\/+$/, "");
  }
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

export async function POST(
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
    const minted = await refreshQrToken({ id: session.user.id, role: session.user.role }, id);
    const baseUrl = resolveBaseUrl(request);
    const qrUrl = `${baseUrl}/attendance/scan?t=${encodeURIComponent(minted.token)}`;

    return NextResponse.json({
      data: {
        qrUrl,
        code: minted.code,
        expiresAt: minted.expiresAt.toISOString(),
        refreshSec: minted.refreshSec,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to refresh QR token.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
