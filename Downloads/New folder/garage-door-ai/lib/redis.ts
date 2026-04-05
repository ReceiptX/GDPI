import { Redis } from "@upstash/redis";

let cachedRedis: Redis | null | undefined;

export function hasRedisConfig() {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL) && Boolean(process.env.UPSTASH_REDIS_REST_TOKEN);
}

export function getRedisClient() {
  if (cachedRedis !== undefined) {
    return cachedRedis;
  }

  if (!hasRedisConfig()) {
    cachedRedis = null;
    return cachedRedis;
  }

  cachedRedis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
  return cachedRedis;
}
