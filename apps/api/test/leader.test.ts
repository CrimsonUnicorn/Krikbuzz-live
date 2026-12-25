import { expect, it, vi } from "vitest";
import WebSocket from "ws";
import { buildApp } from "../src/app";
import { testConfig } from "./helpers/app";
import { createTestDatabase } from "./helpers/db";
import { fan } from "./helpers/predictions";
import { collect, connected } from "./helpers/ws";

const redisUrl = process.env.TEST_REDIS_URL;

it.skipIf(!redisUrl)(
  "takes over after the leader's database session dies, with ordered delivery on both APIs",
  async () => {
    const db = await createTestDatabase();
    const config = testConfig({ REDIS_URL: redisUrl!, SIM_BALL_INTERVAL_MS: "100" });
    const a = buildApp({ config, db: db.pool });
    const b = buildApp({ config, db: db.pool });
    const leader = async (app: typeof a) => (await app.inject("/api/health/leader")).statusCode;
    try {
      const left = await a.listen({ port: 0, host: "127.0.0.1" });
      await vi.waitFor(async () => expect(await leader(a)).toBe(200));
      const right = await b.listen({ port: 0, host: "127.0.0.1" });
      expect(await leader(b)).toBe(503);
      const admin = await fan(a, db.pool, "admin");
      await db.pool.query("UPDATE users SET role='admin' WHERE id=$1", [admin.id]);
      const request = (app: typeof a) =>
        app.inject({
          method: "POST",
          url: "/api/matches/demo/simulate",
          headers: admin.headers,
          payload: { action: "stop" },
        });
      expect((await request(b)).statusCode).toBe(503);
      const sockets = [left, right].map(
        (base) => new WebSocket(base.replace("http:", "ws:") + "/ws?matchId=demo&since=0"),
      );
      const feeds = sockets.map(collect);
      await Promise.all(sockets.map(connected));
      await vi.waitFor(() =>
        expect(feeds.every((feed) => feed.sequences().length >= 2)).toBe(true),
      );
      const killed = await db.pool.query<{ terminated: boolean }>(`
      SELECT pg_terminate_backend(pid) AS terminated FROM pg_locks
      WHERE locktype='advisory' AND classid=727002 AND objid=hashtext(current_schema())::oid
    `);
      expect(killed.rows).toEqual([{ terminated: true }]);
      const before = Math.max(...feeds.map((feed) => feed.sequences().length));
      await vi.waitFor(async () => {
        expect(await leader(a)).toBe(503);
        expect(await leader(b)).toBe(200);
      });
      await vi.waitFor(() =>
        expect(feeds.every((feed) => feed.sequences().length >= before + 2)).toBe(true),
      );
      expect((await request(b)).statusCode).toBe(200);
      const balls = (await a.inject("/api/matches/demo/balls")).json().balls;
      const expected = Array.from({ length: balls.length }, (_, index) => index + 1);
      await vi.waitFor(() => {
        for (const feed of feeds) expect(feed.sequences()).toEqual(expected);
      });
      await vi.waitFor(async () => {
        const { rows } = await db.pool.query("SELECT seq FROM ball_commentary ORDER BY seq");
        expect(rows.map(({ seq }) => seq)).toEqual(expected);
      });
    } finally {
      await Promise.all([a.close(), b.close()]);
      await db.close();
    }
  },
  10_000,
);
