import { NextResponse } from "next/server";
import { markSpringSightAlertRead } from "@/lib/springsight-store";
import { trackError } from "@/lib/telemetry";

export const runtime = "nodejs";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(req: Request, { params }: Context) {
  try {
    const { id } = await params;
    const companyId = new URL(req.url).searchParams.get("companyId") || "gg-demo";
    const alert = await markSpringSightAlertRead(companyId, id);
    if (!alert) {
      return NextResponse.json({ error: "Alert not found" }, { status: 404 });
    }
    return NextResponse.json({ alert });
  } catch (err) {
    await trackError("springsight-alerts", err, { route: "POST /api/springsight/alerts/[id]/read" });
    return NextResponse.json({ error: "Could not update alert" }, { status: 500 });
  }
}
