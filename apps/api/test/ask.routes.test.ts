import { expect, it } from "vitest";
import { buildApp } from "../src/app";
import { refusal } from "../src/modules/ask/compose";
import { appendBall } from "../src/modules/balls/repo";
import { LlmError } from "../src/modules/llm/client";
import { FakeLlmClient } from "../src/modules/llm/fake";
import { createTestDatabase } from "./helpers/db";
import { testConfig } from "./helpers/app";
import { delivery, fan } from "./helpers/predictions";

it("authenticates, validates, grounds answers, refuses missing facts and separates user and gateway limits", async () => {
  const db = await createTestDatabase();
  let time = 0;
  const llm = new FakeLlmClient([
    '{"intent":"topScorer","params":{}}',
    '{"intent":"topScorer","params":{}}',
    new LlmError("BUSY"),
    new LlmError("TIMEOUT"),
  ]);
  const app = buildApp({
    config: testConfig({ ASK_RATE_LIMIT_MAX: "3" }),
    db: db.pool,
    llm,
    now: () => time,
  });
  try {
    await app.ready();
    const a = await fan(app, db.pool, "Alice"),
      b = await fan(app, db.pool, "Bob");
    const url = "/api/matches/demo/ask";
    const ask = (question: string, user = a) =>
      app.inject({ method: "POST", url, headers: user.headers, payload: { question } });
    expect(
      (await app.inject({ method: "POST", url, payload: { question: "score" } })).statusCode,
    ).toBe(401);
    for (const q of [" ", "x".repeat(501)]) expect((await ask(q)).statusCode).toBe(400);
    expect((await ask("Top scorer?")).json()).toEqual({ answer: refusal });
    await appendBall(db.pool, "demo", { ...delivery, runsBat: 4, totalRuns: 4 });
    const response = await ask("Who is the top scorer?");
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ answer: "Ari Das leads with 4 runs." });
    const unsupported = await ask("Who will win?");
    expect(unsupported.statusCode).toBe(200);
    expect(unsupported.json()).toEqual({ answer: refusal });
    const limit = await ask("score");
    expect(limit.statusCode).toBe(429);
    expect(limit.headers["retry-after"]).toBe("60");
    const busy = await ask("score", b);
    expect(busy.statusCode).toBe(429);
    expect(busy.headers["retry-after"]).toBe("1");
    time = 60000;
    expect((await ask("score")).json()).toEqual({ answer: "Innings 1: 4/0 after 0.1 overs." });
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/matches/missing/ask",
          headers: a.headers,
          payload: { question: "score" },
        })
      ).statusCode,
    ).toBe(404);
    expect(llm.calls).toHaveLength(4);
  } finally {
    await app.close();
    await db.close();
  }
});
