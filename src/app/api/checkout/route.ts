import { NextResponse } from "next/server";
import { requireFreshSessionUser } from "@/lib/auth";
import { createPendingOrder } from "@/server/orders/order-service";

export async function POST(request: Request) {
  const authCheck = await requireFreshSessionUser();
  if (!authCheck.user) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const couponCode = body.couponCode as string | undefined;
    const studentDetails = body.studentDetails as
      | {
          studentName?: string;
          studentPhone?: string;
          studentEmail?: string;
          studentClass?: string;
          studentCity?: string;
        }
      | undefined;

    const orderResult = await createPendingOrder(authCheck.user.id, couponCode, studentDetails);
    return NextResponse.json({ data: orderResult }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to initiate checkout.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
