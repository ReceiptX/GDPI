import { NextResponse } from "next/server";
import { getDoorFaxTimeline } from "@/lib/door-fax";
import { trackError, trackWarn } from "@/lib/telemetry";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    doorNumber: string;
  }>;
};

export async function GET(_req: Request, context: RouteContext) {
  try {
    const { doorNumber } = await context.params;
    const normalizedDoorNumber = decodeURIComponent(doorNumber || "").trim();
    if (!normalizedDoorNumber) {
      await trackWarn("door-fax", "missing-door-number", {
        route: "GET /api/door-fax/[doorNumber]",
      });
      return NextResponse.json({ error: "Door number is required" }, { status: 400 });
    }

    const timeline = await getDoorFaxTimeline(normalizedDoorNumber);
    if (!timeline) {
      return NextResponse.json({ error: "Door Fax record not found" }, { status: 404 });
    }

    return NextResponse.json(timeline);
  } catch (err) {
    await trackError("door-fax", err, {
      route: "GET /api/door-fax/[doorNumber]",
    });
    return NextResponse.json({ error: "Could not load Door Fax record" }, { status: 500 });
  }
}
