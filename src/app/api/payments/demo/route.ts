import { NextResponse } from "next/server";
import { requireFreshSessionUser } from "@/lib/auth";
import { processDemoPayment } from "@/server/payments/demo-payment-service";

export async function POST(request: Request) {
  const authCheck = await requireFreshSessionUser();
  if (!authCheck.user) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  try {
    const body = await request.json();
    const { orderId, simulateSuccess = true, paymentMethod = "DEMO_UPI" } = body;

    if (!orderId || typeof orderId !== "string") {
      return NextResponse.json({ error: "orderId is required." }, { status: 400 });
    }

    const result = await processDemoPayment({
      orderId,
      userId: authCheck.user.id,
      simulateSuccess: Boolean(simulateSuccess),
      paymentMethod,
    });

    return NextResponse.json({ data: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment processing failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
