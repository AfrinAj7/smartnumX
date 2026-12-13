import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { exportSheetBuffer } from "@/server/attendance/sheet-service";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (session.user.status !== "ACTIVE" || !hasRole(session.user, ["SUPER_ADMIN", "INSTRUCTOR"])) {
      return NextResponse.json({ error: "Faculty permission required." }, { status: 403 });
    }

    const actor = { id: session.user.id, role: session.user.role };

    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get("sessionId");
    const format = (searchParams.get("format") || "xlsx").toLowerCase();

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required." }, { status: 400 });
    }

    if (format !== "xlsx" && format !== "csv") {
      return NextResponse.json({ error: "format must be 'xlsx' or 'csv'." }, { status: 400 });
    }

    const { buffer, fileName, mimeType } = await exportSheetBuffer(
      actor,
      sessionId,
      format as "xlsx" | "csv",
    );

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
