import { NextResponse } from "next/server";
import { hasRedisConfig } from "@/lib/redis";
import { hasSupabaseRestConfig } from "@/lib/supabase-rest";
import { getTechPhotoStorageProvider, isTechPhotoStorageReady } from "@/lib/tech-photo-storage";

export const runtime = "nodejs";

function isAuthorized(req: Request) {
  const requiredToken = process.env.TELEMETRY_ADMIN_TOKEN;
  if (!requiredToken) {
    return true;
  }

  const authHeader = req.headers.get("authorization") || "";
  if (authHeader === `Bearer ${requiredToken}`) {
    return true;
  }

  const suppliedToken = new URL(req.url).searchParams.get("token") || "";
  return suppliedToken === requiredToken;
}

function nonEmpty(value: string | undefined) {
  return Boolean(value && value.trim().length > 0);
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isMockMode = process.env.MOCK_MODE === "true";
  const techPhotoStorageProvider = getTechPhotoStorageProvider();
  const checks = {
    mockMode: isMockMode,
    nextPublicSiteUrl: nonEmpty(process.env.NEXT_PUBLIC_SITE_URL),
    stripeSecretKey: nonEmpty(process.env.STRIPE_SECRET_KEY),
    stripeWebhookSecret: nonEmpty(process.env.STRIPE_WEBHOOK_SECRET),
    stripePrices:
      nonEmpty(process.env.STRIPE_PRICE_ON_DEMAND) &&
      nonEmpty(process.env.STRIPE_PRICE_HOMEOWNER) &&
      nonEmpty(process.env.STRIPE_PRICE_PRO),
    openAiKey: nonEmpty(process.env.OPENAI_API_KEY),
    redis: hasRedisConfig(),
    telemetryAdminToken: nonEmpty(process.env.TELEMETRY_ADMIN_TOKEN),
    detectorUrl: nonEmpty(process.env.DETECTOR_URL),
    adminReviewToken:
      nonEmpty(process.env.ADMIN_REVIEW_TOKEN) || nonEmpty(process.env.TELEMETRY_ADMIN_TOKEN),
    adminNotificationWebhook: nonEmpty(process.env.ADMIN_NOTIFICATION_WEBHOOK_URL),
    supabase: hasSupabaseRestConfig(),
    springsightAlertWebhook: nonEmpty(process.env.SPRINGSIGHT_ALERT_WEBHOOK_URL),
    techPhotoStorageProvider,
    techPhotoStorageReady: isTechPhotoStorageReady(),
  };

  const requiredForProd = [
    checks.nextPublicSiteUrl,
    checks.stripeSecretKey,
    checks.stripeWebhookSecret,
    checks.stripePrices,
    checks.openAiKey,
    checks.redis,
    checks.telemetryAdminToken,
    checks.techPhotoStorageReady,
  ];

  const readyForProd = !isMockMode && requiredForProd.every(Boolean);
  const readyForMock = isMockMode;

  return NextResponse.json({
    ready: isMockMode ? readyForMock : readyForProd,
    mode: isMockMode ? "mock" : "production",
    checks,
    timestamp: new Date().toISOString(),
  });
}
