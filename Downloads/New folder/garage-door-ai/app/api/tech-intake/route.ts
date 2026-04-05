import { NextResponse } from "next/server";
import { z } from "zod";
import { createTechSubmission } from "@/lib/tech-submissions";
import { trackError, trackWarn } from "@/lib/telemetry";

export const runtime = "nodejs";

const photoSchema = z.object({
  name: z.string().min(1).max(120),
  type: z.string().startsWith("image/"),
  size: z.number().int().positive().max(2_500_000),
  dataUrl: z.string().startsWith("data:image/"),
});

const requestSchema = z.object({
  techName: z.string().min(1).max(80),
  jobReference: z.string().min(1).max(120),
  location: z.string().min(1).max(120),
  doorLabel: z.string().max(80).optional(),
  issueType: z.enum([
    "broken_spring",
    "off_track",
    "cable_issue",
    "opener_issue",
    "panel_damage",
    "routine_service",
    "other",
  ]),
  safetyRisk: z.enum(["safe", "caution", "unsafe"]),
  findings: z.string().min(1).max(1200),
  recommendedWork: z.string().min(1).max(1200),
  quoteAmount: z.string().max(40).optional(),
  notes: z.string().max(1200).optional(),
  photos: z.array(photoSchema).min(1).max(4),
});

export async function POST(req: Request) {
  try {
    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      await trackWarn("tech-intake", "invalid-json-payload", {
        route: "POST /api/tech-intake",
      });
      return NextResponse.json({ error: "Invalid submission payload" }, { status: 400 });
    }

    const parsed = requestSchema.safeParse(payload);
    if (!parsed.success) {
      await trackWarn("tech-intake", "validation-failed", {
        route: "POST /api/tech-intake",
        issueCount: parsed.error.issues.length,
      });
      return NextResponse.json({ error: "Please complete the required form fields." }, { status: 400 });
    }

    const submission = await createTechSubmission(parsed.data);
    return NextResponse.json({
      submissionId: submission.id,
      doorFax: submission.doorFax || null,
      status: submission.status,
      createdAt: submission.createdAt,
    });
  } catch (err) {
    await trackError("tech-intake", err, { route: "POST /api/tech-intake" });
    return NextResponse.json({ error: "Could not save submission" }, { status: 500 });
  }
}
