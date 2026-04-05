import { NextResponse } from "next/server";
import { z } from "zod";
import { registerSpringSightDevice } from "@/lib/springsight-store";
import { trackError, trackWarn } from "@/lib/telemetry";

export const runtime = "nodejs";

const requestSchema = z.object({
  installerCompanyId: z.string().min(1).max(80),
  installerCompanyName: z.string().min(1).max(120),
  technicianName: z.string().min(1).max(80),
  customerName: z.string().min(1).max(120),
  propertyLabel: z.string().min(1).max(120),
  propertyAddress: z.string().min(1).max(200),
  cityState: z.string().min(1).max(120),
  homeownerEmail: z.string().email().optional(),
  monitoredAssetLabel: z.string().max(120).optional(),
  notes: z.string().max(400).optional(),
});

export async function POST(req: Request) {
  try {
    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      await trackWarn("springsight-register", "invalid-json", { route: "POST /api/springsight/devices/register" });
      return NextResponse.json({ error: "Invalid registration payload" }, { status: 400 });
    }

    const parsed = requestSchema.safeParse(payload);
    if (!parsed.success) {
      await trackWarn("springsight-register", "validation-failed", {
        route: "POST /api/springsight/devices/register",
        issueCount: parsed.error.issues.length,
      });
      return NextResponse.json({ error: "Invalid device registration" }, { status: 400 });
    }

    const device = await registerSpringSightDevice(parsed.data);
    return NextResponse.json({ device }, { status: 201 });
  } catch (err) {
    await trackError("springsight-register", err, { route: "POST /api/springsight/devices/register" });
    return NextResponse.json({ error: "Could not register device" }, { status: 500 });
  }
}
