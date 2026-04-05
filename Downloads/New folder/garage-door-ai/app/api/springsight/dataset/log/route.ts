import { NextResponse } from "next/server";
import { z } from "zod";
import { appendDoorFaxModelEvent } from "@/lib/door-fax";
import { trackError, trackWarn } from "@/lib/telemetry";

export const runtime = "nodejs";

const requestSchema = z.object({
  doorNumber: z.string().min(1),
  sourceRecordId: z.string().min(1),
  title: z.string().min(1).max(180),
  summary: z.string().min(1).max(500),
  payload: z.record(z.any()).optional(),
});

export async function POST(req: Request) {
  try {
    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      await trackWarn("springsight-dataset-log", "invalid-json", { route: "POST /api/springsight/dataset/log" });
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const parsed = requestSchema.safeParse(payload);
    if (!parsed.success) {
      await trackWarn("springsight-dataset-log", "validation-failed", {
        route: "POST /api/springsight/dataset/log",
        issueCount: parsed.error.issues.length,
      });
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    await appendDoorFaxModelEvent(parsed.data.doorNumber, {
      sourceRecordId: parsed.data.sourceRecordId,
      title: parsed.data.title,
      summary: parsed.data.summary,
      payload: parsed.data.payload,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    await trackError("springsight-dataset-log", err, { route: "POST /api/springsight/dataset/log" });
    return NextResponse.json({ error: "Could not log model event" }, { status: 500 });
  }
}
