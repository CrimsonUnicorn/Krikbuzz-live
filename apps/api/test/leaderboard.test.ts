import { expect, it, vi } from "vitest";
import WebSocket from "ws";
import { buildApp } from "../src/app";
import { testConfig } from "./helpers/app";
import { createTestDatabase } from "./helpers/db";
import { fan } from "./helpers/predictions";
import { collect, connected } from "./helpers/ws";
import { initialState } from "../src/modules/simulator/engine";

it("ranks across cycles, isolates personal picks and broadcasts after six legal deliveries", async () => {
  const db = await createTestDatabase();
  const app = buildApp({ config: testConfig(), db: db.pool });
  try {
    const url = await app.listen({ host: "127.0.0.1", port: 0 });
    const a = await fan(app, db.pool, "A"),
      b = await fan(app, db.pool, "B"),
      admin = await fan(app, db.pool, "Admin");
    await db.pool.query("UPDATE users SET role='admin' WHERE id=$1", [admin.id]);
    const command = (action: string) =>
      app.inject({
        method: "POST",
        url: "/api/matches/demo/simulate",
        headers: admin.headers,
        payload: { action },
      });
    await command("stop");
    await db.pool
      .query(`INSERT INTO predictions(user_id,match_id,cycle,innings,"over",bucket,points,scored_at)
SELECT id,'demo',1,1,2,'0-5',3,now() FROM users WHERE role='fan'`);
    await db.pool.query("UPDATE match_state SET cycle=2,sim_state=$1", [
      { ...initialState(123, 2), legal: 6 },
    ]);
    const get = async () => (await app.inject("/api/matches/demo/leaderboard")).json().leaderboard;
    expect((await get()).map((r: { userId: string }) => r.userId)).toEqual([a.id, b.id].sort());
    await db.pool.query(
      `INSERT INTO predictions(user_id,match_id,cycle,innings,"over",bucket) VALUES ($1,'demo',2,1,2,'6-10')`,
      [a.id],
    );
    const me = async (headers: typeof a.headers) =>
      (await app.inject({ url: "/api/matches/demo/predictions/me", headers })).json().predictions;
    expect(await me(b.headers)).toEqual([]);
    expect(await me(a.headers)).toHaveLength(1);
    const socket = new WebSocket(url.replace("http:", "ws:") + "/ws?matchId=demo");
    const { frames } = collect(socket);
    await connected(socket);
    for (let i = 0; i < 20; i++) {
      const res = await command("step");
      if (res.json().ball.legalBallsInOver === 6) break;
    }
    await vi.waitFor(() =>
      expect(frames.find((f) => f.type === "leaderboard")?.type).toBe("leaderboard"),
    );
    const board = await get();
    expect(board[0]).toMatchObject({
      rank: 1,
      userId: a.id,
      predictions: 2,
      points: expect.any(Number),
    });
    expect(board[0].points).toBeGreaterThan(3);
    expect(frames.find((f) => f.type === "leaderboard")).toEqual({
      type: "leaderboard",
      matchId: "demo",
      top: board.map(({ rank, userId, name, points }: Record<string, unknown>) => ({
        rank,
        userId,
        name,
        points,
      })),
    });
  } finally {
    await app.close();
    await db.close();
  }
});
