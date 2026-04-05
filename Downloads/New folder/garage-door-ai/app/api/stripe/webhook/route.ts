import { NextResponse } from "next/server";
import Stripe from "stripe";
import { saveBillingState } from "@/lib/billing-store";
import { trackError, trackInfo } from "@/lib/telemetry";

export const runtime = "nodejs";

const PRICE_TO_PLAN = (() => {
  const map: Record<string, string> = {};
  const entries: Array<[string, string | undefined]> = [
    ["on_demand", process.env.STRIPE_PRICE_ON_DEMAND],
    ["homeowner", process.env.STRIPE_PRICE_HOMEOWNER],
    ["pro", process.env.STRIPE_PRICE_PRO],
  ];
  for (const [plan, priceId] of entries) {
    if (priceId) {
      map[priceId] = plan;
    }
  }
  return map;
})();

function getStripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is missing");
  }
  return new Stripe(key, { apiVersion: "2024-06-20" });
}

function getPlanFromPriceId(priceId: string | undefined) {
  if (!priceId) {
    return undefined;
  }
  return PRICE_TO_PLAN[priceId];
}

function isActiveSubscriptionStatus(status: Stripe.Subscription.Status) {
  return status === "active" || status === "trialing" || status === "past_due";
}

export async function POST(req: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    await trackError("stripe-webhook", "STRIPE_WEBHOOK_SECRET is missing", { route: "POST /api/stripe/webhook" });
    return NextResponse.json({ error: "Webhook secret missing" }, { status: 500 });
  }

  let stripe: Stripe;
  try {
    stripe = getStripeClient();
  } catch (err) {
    await trackError("stripe-webhook", err, { route: "POST /api/stripe/webhook" });
    return NextResponse.json({ error: "Stripe is not configured" }, { status: 500 });
  }

  const body = await req.text();
  const sig = req.headers.get("stripe-signature");
  if (!sig) {
    await trackError("stripe-webhook", "Missing stripe-signature header", {});
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch (err) {
    await trackError("stripe-webhook", err, { stage: "signature_verification" });
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object as Stripe.Checkout.Session;
      const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
      const subscriptionId =
        typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
      const plan = session.metadata?.plan || undefined;

      if (plan) {
        await saveBillingState({
          userId: session.metadata?.userId,
          email: session.customer_details?.email || session.customer_email || undefined,
          customerId,
          plan,
          active: true,
          source: event.type,
          mode: session.mode || undefined,
          sessionId: session.id,
          subscriptionId,
        });
      }

      await trackInfo("stripe-webhook", event.type, {
        eventId: event.id,
        sessionId: session.id,
        plan: plan || "unknown",
        customerId,
      });
    }

    if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
      const invoice = event.data.object as Stripe.Invoice;
      const firstLine = invoice.lines?.data?.[0];
      const plan = getPlanFromPriceId(firstLine?.price?.id);
      const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
      if (plan) {
        await saveBillingState({
          customerId,
          email: invoice.customer_email || undefined,
          plan,
          active: event.type === "invoice.paid",
          source: event.type,
          mode: "subscription",
          subscriptionId:
            typeof invoice.subscription === "string" ? invoice.subscription : invoice.subscription?.id,
        });
      }

      await trackInfo("stripe-webhook", event.type, {
        eventId: event.id,
        customerId,
        plan: plan || "unknown",
      });
    }

    if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      const sub = event.data.object as Stripe.Subscription;
      const firstItem = sub.items?.data?.[0];
      const plan = sub.metadata?.plan || getPlanFromPriceId(firstItem?.price?.id);
      const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;

      if (plan) {
        await saveBillingState({
          userId: sub.metadata?.userId,
          customerId,
          plan,
          active: event.type === "customer.subscription.deleted" ? false : isActiveSubscriptionStatus(sub.status),
          source: event.type,
          mode: "subscription",
          subscriptionId: sub.id,
        });
      }

      await trackInfo("stripe-webhook", event.type, {
        eventId: event.id,
        subscriptionId: sub.id,
        status: sub.status,
        plan: plan || "unknown",
      });
    }
  } catch (err) {
    await trackError("stripe-webhook", err, { route: "POST /api/stripe/webhook", eventType: event.type });
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
