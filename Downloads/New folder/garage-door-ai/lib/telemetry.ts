import { getRedisClient } from "@/lib/redis";

type TelemetryLevel = "info" | "warn" | "error";

export type TelemetryEvent = {
  id: string;
  level: TelemetryLevel;
  source: string;
  message: string;
  details?: Record<string, unknown>;
  createdAt: string;
};

const TELEMETRY_KEY = process.env.TELEMETRY_REDIS_KEY || "telemetry:events";
const TELEMETRY_MAX_EVENTS = Number(process.env.TELEMETRY_MAX_EVENTS || 1000);
const memoryEvents: TelemetryEvent[] = [];

function safeDetails(details: unknown) {
  if (!details || typeof details !== "object") {
    return undefined;
  }
  try {
    return JSON.parse(JSON.stringify(details)) as Record<string, unknown>;
  } catch {
    return { note: "details_unserializable" };
  }
}

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function pushTelemetry(level: TelemetryLevel, source: string, message: string, details?: unknown) {
  const event: TelemetryEvent = {
    id: makeId(),
    level,
    source,
    message,
    details: safeDetails(details),
    createdAt: new Date().toISOString(),
  };

  const logPayload = { source, message, details: event.details };
  if (level === "error") {
    console.error("telemetry", logPayload);
  } else if (level === "warn") {
    console.warn("telemetry", logPayload);
  } else {
    console.log("telemetry", logPayload);
  }

  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.lpush(TELEMETRY_KEY, JSON.stringify(event));
      await redis.ltrim(TELEMETRY_KEY, 0, TELEMETRY_MAX_EVENTS - 1);
      return;
    } catch (err) {
      console.error("telemetry-redis-write-failed", err);
    }
  }

  memoryEvents.unshift(event);
  if (memoryEvents.length > TELEMETRY_MAX_EVENTS) {
    memoryEvents.length = TELEMETRY_MAX_EVENTS;
  }
}

export async function trackInfo(source: string, message: string, details?: unknown) {
  await pushTelemetry("info", source, message, details);
}

export async function trackWarn(source: string, message: string, details?: unknown) {
  await pushTelemetry("warn", source, message, details);
}

export async function trackError(source: string, error: unknown, details?: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  await pushTelemetry("error", source, message, details);
}

function parseTelemetry(raw: unknown): TelemetryEvent | null {
  if (!raw) {
    return null;
  }
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as TelemetryEvent;
    } catch {
      return null;
    }
  }
  if (typeof raw === "object") {
    return raw as TelemetryEvent;
  }
  return null;
}

export async function getRecentTelemetryEvents(limit = 100) {
  const cappedLimit = Math.max(1, Math.min(500, limit));
  const redis = getRedisClient();
  if (redis) {
    const rows = await redis.lrange(TELEMETRY_KEY, 0, cappedLimit - 1);
    return rows
      .map((row) => parseTelemetry(row))
      .filter((row): row is TelemetryEvent => Boolean(row));
  }
  return memoryEvents.slice(0, cappedLimit);
}
