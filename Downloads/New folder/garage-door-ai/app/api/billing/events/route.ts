import { NextResponse } from "next/server";
import { getRecentBillingEvents } from "@/lib/billing-store";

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

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const rawLimit = Number(searchParams.get("limit") || 100);
  const limit = Number.isFinite(rawLimit) ? rawLimit : 100;

  const events = await getRecentBillingEvents(limit);
  return NextResponse.json({ events });
}
