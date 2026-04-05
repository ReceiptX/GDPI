import { NextResponse } from "next/server";
import { z } from "zod";
import { listSpringSightAlerts } from "@/lib/springsight-store";
import { trackError } from "@/lib/telemetry";

export const runtime = "nodejs";

const severitySchema = z.enum([
  "monitor",
  "contact_customer",
  "schedule_service",
  "high_callback_risk",
  "unsafe_urgent",
]);

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get("companyId") || "gg-demo";
    const unreadOnly = searchParams.get("unread") === "true";
    const severityParam = searchParams.get("severity");
    const severity = severityParam ? severitySchema.safeParse(severityParam) : null;

    const alerts = await listSpringSightAlerts({
      companyId,
      unreadOnly,
      severity: severity?.success ? severity.data : undefined,
      limit: 100,
    });

    return NextResponse.json({ companyId, alerts });
  } catch (err) {
    await trackError("springsight-alerts", err, { route: "GET /api/springsight/alerts" });
    return NextResponse.json({ error: "Could not load alerts" }, { status: 500 });
  }
}
