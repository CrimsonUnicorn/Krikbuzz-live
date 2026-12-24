import { it, expect } from "vitest";
import { checkLimit, memoryLimiter } from "../src/modules/ratelimit/limiter";
it("isolates matches and fans, slides one slot at a time, rounds Retry-After up", async () => {
  let t = 0;
  const limiter = memoryLimiter({ max: 5, windowMs: 10000 }, () => t);
  const send = (key = "a:demo") => checkLimit(limiter, key);
  await send();
  t = 1001;
  await Promise.all(Array.from({ length: 4 }, () => send()));
  await expect(send()).rejects.toMatchObject({ statusCode: 429, headers: { "Retry-After": "9" } });
  await send("b:demo");
  await send("a:other");
  t = 10000;
  await send();
  await expect(send()).rejects.toMatchObject({ headers: { "Retry-After": "2" } });
  t = 11001;
  await send();
});
