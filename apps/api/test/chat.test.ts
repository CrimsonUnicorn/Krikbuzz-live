import { it, expect, vi } from "vitest";
import WebSocket from "ws";
import { buildApp } from "../src/app";
import { testConfig } from "./helpers/app";
import { createTestDatabase } from "./helpers/db";
import { fan } from "./helpers/predictions";
import { connected, collect } from "./helpers/ws";
it("requires auth, validates messages and delivers history matching the live frame", async () => {
  const db = await createTestDatabase();
  const app = buildApp({ config: testConfig(), db: db.pool });
  try {
    const base = await app.listen({ host: "127.0.0.1", port: 0 });
    const socket = new WebSocket(base.replace("http:", "ws:") + "/ws?matchId=demo");
    const { frames } = collect(socket);
    await connected(socket);
    const { headers } = await fan(app, db.pool, "Pat");
    const url = "/api/matches/demo/chat";
    const post = (text: string) => app.inject({ method: "POST", url, headers, payload: { text } });
    expect((await app.inject({ method: "POST", url, payload: { text: "hi" } })).statusCode).toBe(
      401,
    );
    for (const text of ["  ", "x".repeat(281)]) expect((await post(text)).statusCode).toBe(400);
    const res = await post("  Great catch!  ");
    expect(res.statusCode).toBe(201);
    const { message } = res.json();
    expect(message.text).toBe("Great catch!");
    await vi.waitFor(() => expect(frames).toContainEqual({ type: "chat", ...message }));
    expect((await app.inject(url)).json()).toEqual({ messages: [message] });
    const second = (await post("👏".repeat(280))).json().message;
    expect((await app.inject(url + "?limit=1")).json()).toEqual({ messages: [second] });
    expect((await app.inject(url + "?limit=0")).statusCode).toBe(400);
  } finally {
    await app.close();
    await db.close();
  }
});
