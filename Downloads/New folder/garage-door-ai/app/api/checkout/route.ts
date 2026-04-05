import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { saveBillingState } from "@/lib/billing-store";
import { trackError, trackInfo } from "@/lib/telemetry";

export const runtime = "nodejs";

const PLAN_MAP: Record<string, string | undefined> = {
  on_demand: process.env.STRIPE_PRICE_ON_DEMAND,
  homeowner: process.env.STRIPE_PRICE_HOMEOWNER,
  pro: process.env.STRIPE_PRICE_PRO,
};
const VALID_PLANS = new Set(Object.keys(PLAN_MAP));

type CheckoutBody = {
  plan?: string;
  customerEmail?: string;
  userId?: string;
};

function normalizeEmail(value?: string) {
  const trimmed = value?.trim().toLowerCase();
  if (!trimmed) {
    return undefined;
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(trimmed) ? trimmed : undefined;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as CheckoutBody;
    const plan = body.plan?.trim() || "";
    if (!plan || !VALID_PLANS.has(plan)) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }

    const userId = body.userId?.trim() || `anon_${randomUUID()}`;
    const customerEmail = normalizeEmail(body.customerEmail);
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    if (process.env.MOCK_MODE === "true") {
      await saveBillingState({
        userId,
        email: customerEmail,
        plan,
        active: true,
        source: "mock_checkout",
        mode: plan === "on_demand" ? "payment" : "subscription",
      });
      await trackInfo("checkout", "mock-checkout-complete", { plan, userId, customerEmail });

      const successUrl = new URL("/billing/success", siteUrl);
      successUrl.searchParams.set("mock", "1");
      successUrl.searchParams.set("plan", plan);
      successUrl.searchParams.set("user", userId);
      return NextResponse.json({ url: successUrl.toString() });
    }

    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json(
        { error: "STRIPE_SECRET_KEY is required when MOCK_MODE is false" },
        { status: 500 },
      );
    }
    if (!PLAN_MAP[plan]) {
      return NextResponse.json(
        { error: "Stripe price ID is missing for selected plan" },
        { status: 500 },
      );
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2024-06-20" });
    const mode = plan === "on_demand" ? "payment" : "subscription";
    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode,
      payment_method_types: ["card"],
      customer_email: customerEmail,
      line_items: [{ price: PLAN_MAP[plan]!, quantity: 1 }],
      success_url: `${siteUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/billing/cancel`,
      allow_promotion_codes: true,
      metadata: { userId, plan },
    };

    if (mode === "subscription") {
      sessionParams.subscription_data = {
        metadata: { userId, plan },
      };
    }

    const session = await stripe.checkout.sessions.create(sessionParams);
    await trackInfo("checkout", "checkout-session-created", {
      plan,
      userId,
      customerEmail,
      sessionId: session.id,
      mode,
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Checkout failed";
    await trackError("checkout", err, { route: "POST /api/checkout" });
    console.error("checkout-error", message);
    return NextResponse.json({ error: "Checkout failed" }, { status: 400 });
  }
}
