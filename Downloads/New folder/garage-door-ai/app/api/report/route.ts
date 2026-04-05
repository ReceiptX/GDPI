import { NextResponse } from "next/server";
import { z } from "zod";
import { buildBalanceCheckReport, collectBalanceCheckInsight } from "@/lib/balance-check";
import { appendDoorFaxEvent, resolveDoorFaxRecord } from "@/lib/door-fax";
import { trackError, trackInfo, trackWarn } from "@/lib/telemetry";

export const runtime = "nodejs";

const answersSchema = z.object({
  q1: z.string().min(1),
  q2: z.string(),
  q3: z.string(),
  q4: z.string(),
  q5: z.string(),
  q6: z.string(),
  q7: z.string().min(1),
});

const doorFaxSchema = z.object({
  contactName: z.string().optional(),
  contactEmail: z.string().optional(),
  propertyAddress: z.string().optional(),
  cityState: z.string().optional(),
  propertyLabel: z.string().optional(),
  doorLabel: z.string().optional(),
});

const jsonRequestSchema = z.object({
  answers: answersSchema,
  doorFax: doorFaxSchema.optional(),
  images: z
    .array(
      z.object({
        name: z.string().min(1),
        type: z.string().optional(),
        size: z.number().int().nonnegative().optional(),
        dataUrl: z.string().startsWith("data:image/").optional(),
      }),
    )
    .min(1)
    .max(6),
});

async function parseMultipartRequest(req: Request) {
  const formData = await req.formData();
  const rawAnswers = formData.get("answers");
  if (typeof rawAnswers !== "string") {
    throw new Error("Missing balance-check answers.");
  }

  let parsedAnswers: unknown;
  let parsedDoorFax: unknown = {};
  try {
    parsedAnswers = JSON.parse(rawAnswers);
  } catch {
    throw new Error("Invalid balance-check answers.");
  }

  const rawDoorFax = formData.get("doorFax");
  if (typeof rawDoorFax === "string" && rawDoorFax.trim()) {
    try {
      parsedDoorFax = JSON.parse(rawDoorFax);
    } catch {
      throw new Error("Invalid Door Fax details.");
    }
  }

  const answers = answersSchema.parse(parsedAnswers);
  const doorFax = doorFaxSchema.parse(parsedDoorFax);
  const files = formData
    .getAll("files")
    .filter((value): value is File => value instanceof File && value.size > 0)
    .slice(0, 6);

  if (!files.length) {
    throw new Error("Please upload at least one photo or video.");
  }

  return { answers, doorFax, files };
}

async function parseLegacyJsonRequest(req: Request) {
  const payload = await req.json();
  const parsed = jsonRequestSchema.parse(payload);
  return {
    answers: parsed.answers,
    doorFax: parsed.doorFax,
    files: [],
    legacyImageCount: parsed.images.length,
  };
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    const isMultipart = contentType.includes("multipart/form-data");

    if (isMultipart) {
      let parsedMultipart:
        | {
            answers: z.infer<typeof answersSchema>;
            doorFax?: z.infer<typeof doorFaxSchema>;
            files: File[];
          }
        | null = null;

      try {
        parsedMultipart = await parseMultipartRequest(req);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Invalid balance check request";
        await trackWarn("report", "multipart-validation-failed", {
          route: "POST /api/report",
          message,
        });
        return NextResponse.json({ error: message }, { status: 400 });
      }

      const insight = await collectBalanceCheckInsight(parsedMultipart.files);
      const doorFax = await resolveDoorFaxRecord({
        ...parsedMultipart.doorFax,
        sourceHint: "balance_check",
      });
      await appendDoorFaxEvent({
        doorId: doorFax.doorId,
        propertyId: doorFax.propertyId,
        sourceType: "balance_check",
        sourceRecordId: `balance_${Date.now()}`,
        title: "Free balance check submitted",
        summary: parsedMultipart.answers.q1,
        payload: {
          answers: parsedMultipart.answers,
          mediaMode: insight.mediaMode,
          imageCount: insight.imageCount,
          videoCount: insight.videoCount,
          usedVideoFileName: insight.usedVideoFileName || null,
        },
      });
      const report = buildBalanceCheckReport({
        answers: parsedMultipart.answers,
        insight,
      });

      await trackInfo("report", "balance-check-generated", {
        mediaMode: insight.mediaMode,
        imageCount: insight.imageCount,
        videoCount: insight.videoCount,
        usedVideoFileName: insight.usedVideoFileName || null,
      });

      return NextResponse.json({
        report,
        analysisSource: insight.mediaMode,
        doorFax,
      });
    }

    let parsedJson:
      | {
          answers: z.infer<typeof answersSchema>;
          doorFax?: z.infer<typeof doorFaxSchema>;
          files: File[];
          legacyImageCount: number;
        }
      | null = null;

    try {
      parsedJson = await parseLegacyJsonRequest(req);
    } catch {
      await trackWarn("report", "validation-failed", {
        route: "POST /api/report",
      });
      return NextResponse.json({ error: "Invalid balance check request" }, { status: 400 });
    }

    const doorFax = await resolveDoorFaxRecord({
      ...parsedJson.doorFax,
      sourceHint: "balance_check",
    });
    await appendDoorFaxEvent({
      doorId: doorFax.doorId,
      propertyId: doorFax.propertyId,
      sourceType: "balance_check",
      sourceRecordId: `balance_${Date.now()}`,
      title: "Free balance check submitted",
      summary: parsedJson.answers.q1,
      payload: {
        answers: parsedJson.answers,
        mediaMode: "questionnaire_only",
        imageCount: parsedJson.legacyImageCount,
        videoCount: 0,
      },
    });

    const report = buildBalanceCheckReport({
      answers: parsedJson.answers,
      insight: {
        imageCount: parsedJson.legacyImageCount,
        videoCount: 0,
        mediaMode: "questionnaire_only",
        mediaReason: "Legacy request did not include uploaded files for motion analysis.",
      },
    });

    await trackInfo("report", "legacy-balance-check-generated", {
      imageCount: parsedJson.legacyImageCount,
    });

    return NextResponse.json({
      report,
      analysisSource: "questionnaire_only",
      doorFax,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate balance check";
    await trackError("report", err, { route: "POST /api/report" });
    console.error("report-error", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
