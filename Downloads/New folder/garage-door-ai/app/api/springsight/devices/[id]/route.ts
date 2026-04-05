import { NextResponse } from "next/server";
import { getSpringSightHomeownerView } from "@/lib/springsight-store";
import { trackError } from "@/lib/telemetry";

export const runtime = "nodejs";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(_: Request, { params }: Context) {
  try {
    const { id } = await params;
    const view = await getSpringSightHomeownerView(id);
    if (!view) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    }
    return NextResponse.json(view);
  } catch (err) {
    await trackError("springsight-device", err, { route: "GET /api/springsight/devices/[id]" });
    return NextResponse.json({ error: "Could not load device" }, { status: 500 });
  }
}
