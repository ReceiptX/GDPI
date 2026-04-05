import { NextResponse } from "next/server";
import { getBillingState } from "@/lib/billing-store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId") || searchParams.get("user") || undefined;
  const email = searchParams.get("email") || undefined;
  const customerId = searchParams.get("customerId") || undefined;
  const sessionId = searchParams.get("sessionId") || searchParams.get("session_id") || undefined;
  const subscriptionId =
    searchParams.get("subscriptionId") || searchParams.get("subscription_id") || undefined;

  if (!userId && !email && !customerId && !sessionId && !subscriptionId) {
    return NextResponse.json(
      {
        error:
          "Provide at least one identifier: userId, email, customerId, sessionId, or subscriptionId",
      },
      { status: 400 },
    );
  }

  const state = await getBillingState({ userId, email, customerId, sessionId, subscriptionId });
  if (!state) {
    return NextResponse.json({ error: "Billing state not found" }, { status: 404 });
  }

  return NextResponse.json({ state });
}
