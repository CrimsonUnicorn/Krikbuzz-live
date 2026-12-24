import { expect, it, vi } from "vitest";
import WebSocket from "ws";
import { buildApp } from "../src/app";
import { LlmError } from "../src/modules/llm/client";
import { FakeLlmClient } from "../src/modules/llm/fake";
import { testConfig } from "./helpers/app";
import { createTestDatabase } from "./helpers/db";
import { fan } from "./helpers/predictions";
import { collect, connected } from "./helpers/ws";

it("counts blocked attempts and interleaves only accepted chat with ordered balls for both fans", async () => {
  const db = await createTestDatabase();
  let time = 0;
  const ok = JSON.stringify({ allowed: true, category: "sport" });
  const llm = new FakeLlmClient([
    JSON.stringify({ allowed: false, category: "harassment" }),
    ok,
    ok,
    ok,
    ok,
    new LlmError("TIMEOUT"),
    new LlmError("UNAVAILABLE"),
    "garbage",
    ok,
    ok,
  ]);
  const app = buildApp({
    config: testConfig(),
    db: db.pool,
    now: () => time,
    llm: {
      complete: (input) =>
        input.json ? llm.complete(input) : Promise.resolve("invalid commentary"),
    },
  });
  try {
    const base = await app.listen({ host: "127.0.0.1", port: 0 });
    const a = await fan(app, db.pool, "Alice"),
      b = await fan(app, db.pool, "Bob"),
      admin = await fan(app, db.pool, "admin");
    await db.pool.query("UPDATE users SET role='admin' WHERE id=$1", [admin.id]);
    const simulate = (action: string) =>
      app.inject({
        method: "POST",
        url: "/api/matches/demo/simulate",
        headers: admin.headers,
        payload: { action },
      });
    await simulate("stop");
    const feeds = await Promise.all(
      [1, 2].map(async () => {
        const socket = new WebSocket(base.replace("http:", "ws:") + "/ws?matchId=demo");
        const feed = collect(socket);
        await connected(socket);
        return feed;
      }),
    );
    const url = "/api/matches/demo/chat";
    const post = (text: string, user = a) =>
      app.inject({ method: "POST", url, headers: user.headers, payload: { text } });
    for (const text of ["go die", "scripted harassment"]) {
      const res = await post(text);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("MESSAGE_BLOCKED");
    }
    expect((await app.inject(url)).json()).toEqual({ messages: [] });
    await simulate("step");
    for (let i = 0; i < 3; i++) expect((await post("A" + i)).statusCode).toBe(201);
    const limited = await post("A3");
    expect(limited.statusCode).toBe(429);
    expect(limited.headers["retry-after"]).toBe("10");
    expect(llm.calls).toHaveLength(4);
    await simulate("step");
    for (let i = 0; i < 5; i++) expect((await post("B" + i, b)).statusCode).toBe(201);
    expect((await post("B5", b)).statusCode).toBe(429);
    expect(llm.calls).toHaveLength(9);
    time = 10000;
    expect((await post("Back")).statusCode).toBe(201);
    await simulate("step");
    const messages = (await app.inject(url)).json().messages;
    expect(messages.map((m: { text: string }) => m.text)).toEqual([
      "A0",
      "A1",
      "A2",
      "B0",
      "B1",
      "B2",
      "B3",
      "B4",
      "Back",
    ]);
    for (const feed of feeds) {
      await vi.waitFor(() => expect(feed.sequences()).toEqual([1, 2, 3]));
      expect(feed.frames.filter((f) => f.type === "chat")).toEqual(
        messages.map((m: object) => ({ type: "chat", ...m })),
      );
      expect(feed.frames.filter((f) => f.type !== "commentary").map((f) => f.type)).toEqual([
        "ball",
        "chat",
        "chat",
        "chat",
        "ball",
        ...Array(6).fill("chat"),
        "ball",
      ]);
    }
  } finally {
    await app.close();
    await db.close();
  }
});
