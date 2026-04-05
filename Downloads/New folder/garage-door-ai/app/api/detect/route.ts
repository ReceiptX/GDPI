import { NextResponse } from "next/server";
import { z } from "zod";
import { trackError, trackWarn } from "@/lib/telemetry";

export const runtime = "nodejs";
let lastDetectErrorTelemetryAt = 0;

function shouldTrackDetectError() {
  const now = Date.now();
  if (now - lastDetectErrorTelemetryAt < 15000) {
    return false;
  }
  lastDetectErrorTelemetryAt = now;
  return true;
}

const requestSchema = z.object({
  imageDataUrl: z.string().startsWith("data:image/"),
  confidence: z.number().min(0).max(1).optional(),
  iou: z.number().min(0).max(1).optional(),
  maxDetections: z.number().int().min(1).max(100).optional(),
});

const responseSchema = z.object({
  detections: z.array(
    z.object({
      label: z.string(),
      score: z.number(),
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    }),
  ),
  model: z.string().optional(),
  elapsedMs: z.number().optional(),
  error: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      await trackWarn("detect", "invalid-json-payload", { route: "POST /api/detect" });
      return NextResponse.json({ error: "Invalid detect payload" }, { status: 400 });
    }
    const parsed = requestSchema.safeParse(payload);
    if (!parsed.success) {
      await trackWarn("detect", "validation-failed", {
        route: "POST /api/detect",
        issueCount: parsed.error.issues.length,
      });
      return NextResponse.json({ error: "Invalid detect request" }, { status: 400 });
    }

    const detectorUrl = process.env.DETECTOR_URL || "http://127.0.0.1:8001/detect";
    const timeoutMs = Number(process.env.DETECTOR_TIMEOUT_MS || 8000);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const upstreamRes = await fetch(detectorUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_data_url: parsed.data.imageDataUrl,
          confidence: parsed.data.confidence ?? 0.35,
          iou: parsed.data.iou ?? 0.45,
          max_detections: parsed.data.maxDetections ?? 15,
        }),
        signal: controller.signal,
      });

      const upstreamJson = await upstreamRes.json().catch(() => ({}));
      if (!upstreamRes.ok) {
        const error =
          typeof upstreamJson?.error === "string"
            ? upstreamJson.error
            : typeof upstreamJson?.detail === "string"
              ? upstreamJson.detail
            : "Detector service returned an error";
        if (shouldTrackDetectError()) {
          await trackError("detect", error, {
            route: "POST /api/detect",
            detectorUrl,
            status: upstreamRes.status,
          });
        }
        return NextResponse.json({ error }, { status: 502 });
      }

      const normalized = responseSchema.safeParse(upstreamJson);
      if (!normalized.success) {
        if (shouldTrackDetectError()) {
          await trackError("detect", "invalid-detector-response", {
            route: "POST /api/detect",
            detectorUrl,
          });
        }
        return NextResponse.json({ error: "Detector response format was invalid" }, { status: 502 });
      }

      return NextResponse.json(normalized.data);
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Detector request failed";
    if (message.toLowerCase().includes("abort")) {
      if (shouldTrackDetectError()) {
        await trackError("detect", "detector-timeout", { route: "POST /api/detect" });
      }
      return NextResponse.json(
        { error: "Detector request timed out. Check detector server status." },
        { status: 504 },
      );
    }
    if (shouldTrackDetectError()) {
      await trackError("detect", err, { route: "POST /api/detect" });
    }
    console.error("detect-proxy-error", message);
    return NextResponse.json({ error: "Detector service unavailable" }, { status: 502 });
  }
}
