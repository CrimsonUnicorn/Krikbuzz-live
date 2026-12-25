import { expect, it, vi } from "vitest";
import { createClient } from "@redis/client";
import { randomUUID } from "node:crypto";
import { buildApp } from "../src/app";
import { redisRateLimitStore } from "../src/modules/ratelimit/redisStore";
import { testConfig } from "./helpers/app";
import { createTestDatabase } from "./helpers/db";
import { fan } from "./helpers/predictions";

const redisUrl = process.env.TEST_REDIS_URL;

it.skipIf(!redisUrl)(
  "enforces the chat window across both APIs, including blocked attempts and concurrent posts",
  async () => {
    const db = await createTestDatabase();
    const config = testConfig({ REDIS_URL: redisUrl!, ASK_RATE_LIMIT_MAX: "1" });
    const a = buildApp({ config, db: db.pool });
    const b = buildApp({ config, db: db.pool });
    try {
      await Promise.all([a.ready(), b.ready()]);
      const alice = await fan(a, db.pool, "Alice");
      const bob = await fan(b, db.pool, "Bob");
      const post = (api: typeof a, text: string, user = alice) =>
        api.inject({
          method: "POST",
          url: "/api/matches/demo/chat",
          headers: user.headers,
          payload: { text },
        });
      expect((await post(a, "go die")).statusCode).toBe(422);
      const results = await Promise.all(
        Array.from({ length: 5 }, (_, i) => post(i % 2 ? a : b, `Great cricket ${i}`)),
      );
      expect(results.map((res) => res.statusCode).sort()).toEqual([201, 201, 201, 201, 429]);
      expect(
        Number(results.find((res) => res.statusCode === 429)!.headers["retry-after"]),
      ).toBeGreaterThan(0);
      expect((await post(a, "Again")).statusCode).toBe(429);
      expect((await post(b, "Nice shot", bob)).statusCode).toBe(201);

      const ask = (api: typeof a) =>
        api.inject({
          method: "POST",
          url: "/api/matches/demo/ask",
          headers: alice.headers,
          payload: { question: "Who is the top scorer?" },
        });
      expect((await ask(b)).statusCode).toBe(200);
      expect((await ask(a)).statusCode).toBe(429);
    } finally {
      await Promise.all([a.close(), b.close()]);
      await db.close();
    }
  },
);

it.skipIf(!redisUrl)(
  "shares sliding windows between Redis clients and expires unused slots",
  async () => {
    const a = createClient({ url: redisUrl, socket: { reconnectStrategy: false } });
    const b = a.duplicate();
    for (const client of [a, b]) client.on("error", console.error);
    try {
      await Promise.all([a.connect(), b.connect()]);
      const namespace = `test:${randomUUID()}`;
      const options = { max: 1, windowMs: 400 };
      const left = redisRateLimitStore(a, namespace, options);
      const right = redisRateLimitStore(b, namespace, options);
      expect(await left.acquire("alice:demo")).toBe(0);
      const retry = await right.acquire("alice:demo");
      expect(retry).toBeGreaterThan(0);
      expect(retry).toBeLessThanOrEqual(400);
      expect(await right.acquire("alice:other")).toBe(0);
      await vi.waitFor(async () => expect(await right.acquire("alice:demo")).toBe(0));
      await vi.waitFor(async () => {
        expect(await a.exists(`krikbuzz:${namespace}:ratelimit:alice:other`)).toBe(0);
      });
    } finally {
      for (const client of [a, b]) if (client.isOpen) client.destroy();
    }
  },
);
