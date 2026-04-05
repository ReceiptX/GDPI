import { NextResponse } from "next/server";
import { getSpringSightDashboardData } from "@/lib/springsight-store";
import { trackError } from "@/lib/telemetry";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get("companyId") || "gg-demo";
    const dashboard = await getSpringSightDashboardData(companyId);
    return NextResponse.json(dashboard);
  } catch (err) {
    await trackError("springsight-dashboard", err, { route: "GET /api/springsight/dashboard" });
    return NextResponse.json({ error: "Could not load dashboard" }, { status: 500 });
  }
}
