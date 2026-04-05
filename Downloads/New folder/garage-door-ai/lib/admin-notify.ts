import { TechSubmissionRecord } from "@/types";
import { trackError, trackInfo } from "@/lib/telemetry";

const ADMIN_NOTIFICATION_WEBHOOK_URL = process.env.ADMIN_NOTIFICATION_WEBHOOK_URL || "";

function getReviewUrl(submissionId: string) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const adminToken = process.env.ADMIN_REVIEW_TOKEN || process.env.TELEMETRY_ADMIN_TOKEN || "";
  const url = new URL("/admin/review", siteUrl);
  if (adminToken) {
    url.searchParams.set("token", adminToken);
  }
  url.searchParams.set("submission", submissionId);
  return url.toString();
}

export async function notifyAdminOfSubmission(submission: TechSubmissionRecord) {
  if (!ADMIN_NOTIFICATION_WEBHOOK_URL) {
    return;
  }

  const reviewUrl = getReviewUrl(submission.id);
  const payload = {
    event: "tech_submission_created",
    submissionId: submission.id,
    techName: submission.techName,
    jobReference: submission.jobReference,
    location: submission.location,
    issueType: submission.issueType,
    safetyRisk: submission.safetyRisk,
    doorFaxDoorNumber: submission.doorFax?.doorNumber || null,
    doorFaxDoorLabel: submission.doorFax?.doorLabel || null,
    quoteAmount: submission.quoteAmount || null,
    photoCount: submission.photos.length,
    createdAt: submission.createdAt,
    reviewUrl,
    summary: `${submission.techName} submitted ${submission.jobReference} (${submission.issueType}) for review.`,
  };

  try {
    const response = await fetch(ADMIN_NOTIFICATION_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Admin webhook failed with status ${response.status}`);
    }

    await trackInfo("tech-intake", "admin-notification-sent", {
      submissionId: submission.id,
      webhookConfigured: true,
    });
  } catch (err) {
    await trackError("tech-intake", err, {
      stage: "admin-notification",
      submissionId: submission.id,
    });
  }
}
