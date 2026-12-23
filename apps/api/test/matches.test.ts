import { expect, it } from "vitest";
import { buildApp } from "../src/app";
import { createRunner } from "../src/modules/simulator/runner";
import { createTestDatabase } from "./helpers/db";
import { testConfig } from "./helpers/app";
import { computeScoreboard } from "@krikbuzz/shared";
it("serves public summaries, validates queries and returns complete replay or explicit pages", async () => {
  const db = await createTestDatabase();
  const app = buildApp({ db: db.pool, config: testConfig() });
  const get = (path: string) => app.inject({ url: "/api/matches" + path });
  const path = "/demo/balls";
  try {
    expect((await get(path)).json()).toEqual({ balls: [] });
    for (const url of ["/missing", "/missing/balls"]) expect((await get(url)).statusCode).toBe(404);
    for (const query of [
      "since=-1",
      "since=0.1",
      "since=x",
      "limit=1001",
      "limit=0",
      "since=1&since=2",
    ])
      expect((await get(path + "?" + query)).statusCode).toBe(400);
    const runner = createRunner(db.pool, 100);
    const balls = await Promise.all([runner.step(), runner.step(), runner.step()]);
    expect((await get(path + "?since=0")).json()).toEqual({ balls });
    expect((await get(path + "?since=1")).json()).toEqual({ balls: balls.slice(1) });
    expect((await get(path + "?limit=2")).json()).toEqual({
      balls: balls.slice(0, 2),
      nextSince: 2,
    });
    expect((await get("/demo")).json().scoreboard).toEqual(computeScoreboard(balls));
    expect((await get("")).json().matches[0]).toMatchObject({
      id: "demo",
      status: "live",
      scoreboard: computeScoreboard(balls),
    });
    await db.pool
      .query(`INSERT INTO balls(match_id,seq,cycle,innings,"over",delivery_in_over,legal_balls_in_over,is_legal,batter_id,bowler_id,runs_bat,extras_runs)
 SELECT 'demo',n,n,1,1,1,1,true,1,12,0,0 FROM generate_series(4,1002) n;
 UPDATE match_state SET last_seq=1002,cycle=1002`);
    expect((await get(path)).json().balls.map((b: { seq: number }) => b.seq)).toEqual(
      Array.from({ length: 1002 }, (_, i) => i + 1),
    );
  } finally {
    await app.close();
    await db.close();
  }
});
