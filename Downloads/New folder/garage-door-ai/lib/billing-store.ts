import { getRedisClient } from "@/lib/redis";

export type BillingState = {
  userId?: string;
  email?: string;
  customerId?: string;
  plan: string;
  active: boolean;
  source: string;
  mode?: string;
  sessionId?: string;
  subscriptionId?: string;
  updatedAt: string;
};

type BillingUpdate = Omit<BillingState, "updatedAt">;

const BILLING_EVENTS_KEY = process.env.BILLING_EVENTS_KEY || "billing:events";
const BILLING_EVENTS_LIMIT = Number(process.env.BILLING_EVENTS_LIMIT || 500);
const BILLING_TTL_SECONDS = Number(process.env.BILLING_TTL_SECONDS || 60 * 60 * 24 * 365);
const memoryStore = new Map<string, BillingState>();
const memoryEvents: BillingState[] = [];

function normalizeEmail(email: string | undefined) {
  return email?.trim().toLowerCase() || undefined;
}

function normalizeId(value: string | undefined) {
  return value?.trim() || undefined;
}

function userKey(userId: string) {
  return `billing:user:${userId}`;
}

function emailKey(email: string) {
  return `billing:email:${email}`;
}

function customerKey(customerId: string) {
  return `billing:customer:${customerId}`;
}

function sessionKey(sessionId: string) {
  return `billing:session:${sessionId}`;
}

function subscriptionKey(subscriptionId: string) {
  return `billing:subscription:${subscriptionId}`;
}

function buildKeys(state: BillingState) {
  const keys: string[] = [];
  if (state.userId) {
    keys.push(userKey(state.userId));
  }
  if (state.email) {
    keys.push(emailKey(state.email));
  }
  if (state.customerId) {
    keys.push(customerKey(state.customerId));
  }
  if (state.sessionId) {
    keys.push(sessionKey(state.sessionId));
  }
  if (state.subscriptionId) {
    keys.push(subscriptionKey(state.subscriptionId));
  }
  return keys;
}

function parseState(raw: unknown): BillingState | null {
  if (!raw) {
    return null;
  }
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as BillingState;
    } catch {
      return null;
    }
  }
  if (typeof raw === "object") {
    return raw as BillingState;
  }
  return null;
}

export async function saveBillingState(update: BillingUpdate) {
  const plan = update.plan?.trim();
  if (!plan) {
    return;
  }

  const state: BillingState = {
    ...update,
    plan,
    userId: normalizeId(update.userId),
    email: normalizeEmail(update.email),
    customerId: normalizeId(update.customerId),
    updatedAt: new Date().toISOString(),
  };
  const keys = buildKeys(state);

  const redis = getRedisClient();
  if (redis) {
    for (const key of keys) {
      await redis.set(key, JSON.stringify(state), { ex: BILLING_TTL_SECONDS });
    }
    await redis.lpush(BILLING_EVENTS_KEY, JSON.stringify(state));
    await redis.ltrim(BILLING_EVENTS_KEY, 0, BILLING_EVENTS_LIMIT - 1);
    return;
  }

  for (const key of keys) {
    memoryStore.set(key, state);
  }
  memoryEvents.unshift(state);
  if (memoryEvents.length > BILLING_EVENTS_LIMIT) {
    memoryEvents.length = BILLING_EVENTS_LIMIT;
  }
}

export async function getBillingState(args: {
  userId?: string;
  email?: string;
  customerId?: string;
  sessionId?: string;
  subscriptionId?: string;
}) {
  const keys: string[] = [];
  const userId = normalizeId(args.userId);
  const email = normalizeEmail(args.email);
  const customerId = normalizeId(args.customerId);
  const sessionId = normalizeId(args.sessionId);
  const subscriptionId = normalizeId(args.subscriptionId);

  if (userId) {
    keys.push(userKey(userId));
  }
  if (email) {
    keys.push(emailKey(email));
  }
  if (customerId) {
    keys.push(customerKey(customerId));
  }
  if (sessionId) {
    keys.push(sessionKey(sessionId));
  }
  if (subscriptionId) {
    keys.push(subscriptionKey(subscriptionId));
  }
  if (!keys.length) {
    return null;
  }

  const redis = getRedisClient();
  if (redis) {
    for (const key of keys) {
      const raw = await redis.get(key);
      const parsed = parseState(raw);
      if (parsed) {
        return parsed;
      }
    }
    return null;
  }

  for (const key of keys) {
    const state = memoryStore.get(key);
    if (state) {
      return state;
    }
  }
  return null;
}

export async function getRecentBillingEvents(limit = 50) {
  const cappedLimit = Math.max(1, Math.min(200, limit));
  const redis = getRedisClient();
  if (redis) {
    const rows = await redis.lrange(BILLING_EVENTS_KEY, 0, cappedLimit - 1);
    return rows
      .map((row) => parseState(row))
      .filter((row): row is BillingState => Boolean(row));
  }
  return memoryEvents.slice(0, cappedLimit);
}
