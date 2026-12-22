const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60_000;
const PRUNE_ABOVE_KEYS = 10_000;

/**
 * In-memory sliding window over failed logins (per instance). An attempt is counted when it
 * starts, so parallel guesses cannot all slip through, and is refunded if it succeeds.
 */
export function createLoginLimiter(now: () => number = Date.now) {
  const attempts = new Map<string, number[]>();

  const recent = (key: string) =>
    (attempts.get(key) ?? []).filter((time) => time > now() - WINDOW_MS);

  function prune(): void {
    for (const key of attempts.keys()) {
      if (recent(key).length === 0) attempts.delete(key);
    }
  }

  return {
    /** Returns 0 when the attempt may proceed, otherwise the milliseconds to wait. */
    acquire(key: string): number {
      if (attempts.size > PRUNE_ABOVE_KEYS) prune();
      const times = recent(key);
      if (times.length >= MAX_FAILURES) return times[0]! + WINDOW_MS - now();
      attempts.set(key, [...times, now()]);
      return 0;
    },
    refund(key: string): void {
      attempts.get(key)?.pop();
    },
  };
}
