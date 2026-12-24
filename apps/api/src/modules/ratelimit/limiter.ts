import { HttpError } from "../../plugins/errors";

export interface RateLimitStore {
  // Return milliseconds until the next available slot, or zero on success.
  acquire(key: string): Promise<number>;
}
export function memoryLimiter(
  { max, windowMs }: { max: number; windowMs: number },
  now: () => number = Date.now,
): RateLimitStore {
  const windows = new Map<string, number[]>();
  let cleanupAt = 0;
  return {
    async acquire(key) {
      const time = now();
      const cutoff = time - windowMs;
      if (time >= cleanupAt) {
        for (const [k, times] of windows) if (times.at(-1)! <= cutoff) windows.delete(k);
        cleanupAt = time + windowMs;
      }
      const current = (windows.get(key) ?? []).filter((t) => t > cutoff);
      if (current.length >= max) return current[0]! - cutoff;
      current.push(time);
      windows.set(key, current);
      return 0;
    },
  };
}

export async function checkLimit(store: RateLimitStore, key: string) {
  const wait = await store.acquire(key);
  if (wait)
    throw new HttpError(429, "RATE_LIMITED", "Too many attempts", {
      "Retry-After": String(Math.ceil(wait / 1000)),
    });
}
