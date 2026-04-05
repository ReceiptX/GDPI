import { getRedisClient } from "@/lib/redis";
import { notifyAdminOfSubmission } from "@/lib/admin-notify";
import { appendDoorFaxEvent, resolveDoorFaxRecord } from "@/lib/door-fax";
import { persistTechSubmissionPhotos } from "@/lib/tech-photo-storage";
import { trackInfo } from "@/lib/telemetry";
import { TechSubmissionPayload, TechSubmissionRecord } from "@/types";

const SUBMISSION_INDEX_KEY =
  process.env.TECH_SUBMISSIONS_INDEX_KEY || "tech-submissions:index";
const TRAINING_QUEUE_KEY =
  process.env.TECH_TRAINING_QUEUE_KEY || "tech-submissions:training-queue";
const SUBMISSION_LIMIT = Number(process.env.TECH_SUBMISSIONS_LIMIT || 500);

const memoryStore = new Map<string, TechSubmissionRecord>();
const memoryOrder: string[] = [];
const memoryTrainingQueue: TechSubmissionRecord[] = [];

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sub_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function submissionKey(id: string) {
  return `tech-submission:${id}`;
}

function parseSubmission(raw: unknown) {
  if (!raw) {
    return null;
  }
  const normalize = (value: TechSubmissionRecord) =>
    ({
      ...value,
      photos: Array.isArray(value.photos)
        ? value.photos.map((photo, index) => ({
            ...photo,
            id: photo.id || `legacy-photo-${index}`,
            fileName: photo.fileName || "",
            storageKey:
              photo.storageKey ||
              (photo.fileName
                ? `${value.id}/${photo.fileName}`
                : ""),
            storageProvider: photo.storageProvider || (photo.fileName ? "local" : undefined),
          }))
        : [],
    }) as TechSubmissionRecord;
  if (typeof raw === "string") {
    try {
      return normalize(JSON.parse(raw) as TechSubmissionRecord);
    } catch {
      return null;
    }
  }
  if (typeof raw === "object") {
    return normalize(raw as TechSubmissionRecord);
  }
  return null;
}

function normalizePayload(payload: TechSubmissionPayload): TechSubmissionPayload {
  return {
    techName: payload.techName.trim(),
    jobReference: payload.jobReference.trim(),
    location: payload.location.trim(),
    doorLabel: payload.doorLabel?.trim() || undefined,
    issueType: payload.issueType,
    safetyRisk: payload.safetyRisk,
    findings: payload.findings.trim(),
    recommendedWork: payload.recommendedWork.trim(),
    quoteAmount: payload.quoteAmount?.trim() || undefined,
    notes: payload.notes?.trim() || undefined,
    photos: payload.photos,
  };
}

async function saveSubmissionRecord(record: TechSubmissionRecord) {
  const redis = getRedisClient();
  if (redis) {
    await redis.set(submissionKey(record.id), JSON.stringify(record));
    return;
  }
  memoryStore.set(record.id, record);
}

export async function getTechSubmissionRecord(id: string) {
  const redis = getRedisClient();
  if (redis) {
    const raw = await redis.get(submissionKey(id));
    return parseSubmission(raw);
  }
  return memoryStore.get(id) || null;
}

export async function createTechSubmission(payload: TechSubmissionPayload) {
  const normalized = normalizePayload(payload);
  const id = makeId();
  const storedPhotos = await persistTechSubmissionPhotos(id, normalized.photos);
  const doorFax = await resolveDoorFaxRecord({
    contactName: normalized.techName,
    propertyAddress: normalized.location,
    propertyLabel: normalized.location,
    doorLabel: normalized.doorLabel,
    sourceHint: "tech_submission",
  });
  const record: TechSubmissionRecord = {
    ...normalized,
    id,
    doorFax,
    photos: storedPhotos,
    status: "pending_review",
    createdAt: new Date().toISOString(),
  };

  await saveSubmissionRecord(record);

  const redis = getRedisClient();
  if (redis) {
    await redis.lpush(SUBMISSION_INDEX_KEY, record.id);
    await redis.ltrim(SUBMISSION_INDEX_KEY, 0, SUBMISSION_LIMIT - 1);
  } else {
    memoryOrder.unshift(record.id);
    if (memoryOrder.length > SUBMISSION_LIMIT) {
      const removed = memoryOrder.splice(SUBMISSION_LIMIT);
      for (const id of removed) {
        memoryStore.delete(id);
      }
    }
  }

  await trackInfo("tech-intake", "submission-created", {
    submissionId: record.id,
    photoCount: record.photos.length,
    issueType: record.issueType,
    doorNumber: record.doorFax?.doorNumber || null,
  });

  await appendDoorFaxEvent({
    doorId: doorFax.doorId,
    propertyId: doorFax.propertyId,
    sourceType: "tech_submission",
    sourceRecordId: record.id,
    title: "Tech service record added",
    summary: `${record.issueType} / ${record.safetyRisk}`,
    payload: {
      techName: record.techName,
      jobReference: record.jobReference,
      findings: record.findings,
      recommendedWork: record.recommendedWork,
      quoteAmount: record.quoteAmount || null,
      photoCount: record.photos.length,
    },
  });

  await notifyAdminOfSubmission(record);

  return record;
}

export async function listTechSubmissions(limit = 100) {
  const cappedLimit = Math.max(1, Math.min(200, limit));
  const redis = getRedisClient();

  if (redis) {
    const ids = await redis.lrange(SUBMISSION_INDEX_KEY, 0, cappedLimit - 1);
    const submissions: TechSubmissionRecord[] = [];
    for (const id of ids) {
      const raw = await redis.get(submissionKey(String(id)));
      const parsed = parseSubmission(raw);
      if (parsed) {
        submissions.push(parsed);
      }
    }
    return submissions;
  }

  return memoryOrder
    .slice(0, cappedLimit)
    .map((id) => memoryStore.get(id))
    .filter((record): record is TechSubmissionRecord => Boolean(record));
}

export async function sendSubmissionToTraining(id: string) {
  const existing = await getTechSubmissionRecord(id);
  if (!existing) {
    return null;
  }

  if (existing.status === "training_submitted") {
    return existing;
  }

  const updated: TechSubmissionRecord = {
    ...existing,
    status: "training_submitted",
    submittedToTrainingAt: new Date().toISOString(),
  };

  await saveSubmissionRecord(updated);

  const redis = getRedisClient();
  if (redis) {
    await redis.lpush(TRAINING_QUEUE_KEY, JSON.stringify(updated));
    await redis.ltrim(TRAINING_QUEUE_KEY, 0, SUBMISSION_LIMIT - 1);
  } else {
    memoryTrainingQueue.unshift(updated);
    if (memoryTrainingQueue.length > SUBMISSION_LIMIT) {
      memoryTrainingQueue.length = SUBMISSION_LIMIT;
    }
  }

  await trackInfo("tech-intake", "submission-sent-to-training", {
    submissionId: updated.id,
    issueType: updated.issueType,
  });

  return updated;
}
