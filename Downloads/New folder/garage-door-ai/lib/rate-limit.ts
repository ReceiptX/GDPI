import { Ratelimit } from "@upstash/ratelimit";
import { getRedisClient, hasRedisConfig } from "@/lib/redis";

type Limiter = {
  limit: (identifier: string) => Promise<{ success: boolean }>;
};

const isMockMode = process.env.MOCK_MODE === "true";

let limiter: Limiter;

if (!isMockMode && hasRedisConfig()) {
  const redis = getRedisClient()!;
  const upstashLimiter = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(10, "300 s"),
    analytics: true,
  });

  limiter = {
    limit: async (identifier: string) => {
      const { success } = await upstashLimiter.limit(identifier);
      return { success };
    },
  };
} else {
  limiter = {
    limit: async () => ({ success: true }),
  };
}

export { limiter };
