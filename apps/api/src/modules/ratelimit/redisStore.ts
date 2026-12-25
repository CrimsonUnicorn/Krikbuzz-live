import { randomUUID } from "node:crypto";
import type { createClient } from "@redis/client";
import { HttpError } from "../../plugins/errors";
import type { RateLimitStore } from "./limiter";

const acquireSlot = `
local clock = redis.call('TIME')
local now = clock[1] * 1000 + math.floor(clock[2] / 1000)
local window = tonumber(ARGV[2])
local cutoff = now - window
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', cutoff)
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[1]) then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return tonumber(oldest[2]) - cutoff
end
redis.call('ZADD', KEYS[1], now, ARGV[3])
redis.call('PEXPIRE', KEYS[1], window)
return 0
`;

export function redisRateLimitStore(
  client: Pick<ReturnType<typeof createClient>, "eval">,
  namespace: string,
  { max, windowMs }: { max: number; windowMs: number },
): RateLimitStore {
  return {
    async acquire(key) {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        const wait = await Promise.race([
          client.eval(acquireSlot, {
            keys: [`krikbuzz:${namespace}:ratelimit:${key}`],
            arguments: [String(max), String(windowMs), randomUUID()],
          }),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(() => reject(new Error("Redis rate limit timed out")), 1000);
          }),
        ]);
        if (typeof wait !== "number") throw new Error("Unexpected Redis rate limit reply");
        return wait;
      } catch (cause) {
        const error = new HttpError(503, "RATE_LIMIT_UNAVAILABLE", "Rate limiter unavailable", {
          "Retry-After": "1",
        });
        error.cause = cause;
        throw error;
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
