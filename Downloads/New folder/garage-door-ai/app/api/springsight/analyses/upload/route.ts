import { NextResponse } from "next/server";
import { z } from "zod";
import { uploadSpringSightAnalysis } from "@/lib/springsight-store";
import { trackError, trackWarn } from "@/lib/telemetry";

export const runtime = "nodejs";

const audioEventSchema = z.object({
  timestampSec: z.number().min(0),
  soundType: z.enum(["popping", "screeching", "grinding", "banging", "hard_landing"]),
  severity: z.number().min(0).max(1),
});

const requestSchema = z.object({
  deviceId: z.string().min(1),
  capturedAt: z.string().datetime(),
  sourceType: z.enum(["phase1_video", "phase2_live", "phase3_device"]),
  video: z.object({
    maxVerticalDifferencePx: z.number().min(0),
    normalizedLiftAsymmetry: z.number().min(0).max(1),
    twistSeverity: z.number().min(0).max(1),
    jerkScore: z.number().min(0).max(1),
    smoothnessScore: z.number().min(0).max(1),
    varianceScore: z.number().min(0).max(1),
    topSlopeDeg: z.number().optional(),
    baselineTopSlopeDeg: z.number().optional(),
    maxSlopeDeviationDeg: z.number().min(0).optional(),
    slopeVarianceDeg: z.number().min(0).optional(),
    inferredLowerEdgeSkewPx: z.number().min(0).optional(),
    leftTravelPx: z.number().min(0).optional(),
    rightTravelPx: z.number().min(0).optional(),
    travelDeltaPx: z.number().min(0).optional(),
    anchorTrackingConfidence: z.number().min(0).max(1).optional(),
    analysisMode: z.string().max(60).optional(),
    baselineUsed: z.boolean().optional(),
  }),
  audio: z.object({
    overallSeverity: z.number().min(0).max(1),
    screechSeverity: z.number().min(0).max(1),
    grindingSeverity: z.number().min(0).max(1),
    poppingSeverity: z.number().min(0).max(1),
    hardLandingSeverity: z.number().min(0).max(1),
    repeatedEventCount: z.number().int().min(0).max(100),
    events: z.array(audioEventSchema).max(100),
  }),
});

export async function POST(req: Request) {
  try {
    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      await trackWarn("springsight-analysis", "invalid-json", { route: "POST /api/springsight/analyses/upload" });
      return NextResponse.json({ error: "Invalid analysis payload" }, { status: 400 });
    }

    const parsed = requestSchema.safeParse(payload);
    if (!parsed.success) {
      await trackWarn("springsight-analysis", "validation-failed", {
        route: "POST /api/springsight/analyses/upload",
        issueCount: parsed.error.issues.length,
      });
      return NextResponse.json({ error: "Invalid analysis upload" }, { status: 400 });
    }

    const result = await uploadSpringSightAnalysis(parsed.data);
    if (!result) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    await trackError("springsight-analysis", err, { route: "POST /api/springsight/analyses/upload" });
    return NextResponse.json({ error: "Could not upload analysis" }, { status: 500 });
  }
}
