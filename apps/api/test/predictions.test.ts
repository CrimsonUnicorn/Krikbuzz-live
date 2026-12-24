import { expect, it, vi } from "vitest";
import { buildApp } from "../src/app";
import { appendBall } from "../src/modules/balls/repo";
import { testConfig } from "./helpers/app";
import { createTestDatabase } from "./helpers/db";
import { delivery, fan } from "./helpers/predictions";
it("serializes duplicate and wide-ball races under the match lock", async () => {
  const db = await createTestDatabase();
  const app = buildApp({ config: testConfig(), db: db.pool });
  try {
    await app.ready();
    const a = await fan(app, db.pool, "A"),
      b = await fan(app, db.pool, "B");
    const post = (over = 2, headers = a.headers, bucket = "0-5", id = "demo") =>
      app.inject({
        method: "POST",
        url: "/api/matches/" + id + "/predictions",
        headers,
        payload: { innings: 1, over, bucket },
      });
    expect((await post(2, { authorization: "" })).statusCode).toBe(401);
    expect((await post()).statusCode).toBe(422);
    await appendBall(db.pool, "demo", delivery);
    expect((await post(2, a.headers, "bad")).statusCode).toBe(400);
    expect((await post(2, a.headers, "0-5", "unknown")).statusCode).toBe(404);
    for (const over of [1, 3, 21]) expect((await post(over)).statusCode).toBe(422);
    const responses = await Promise.all(Array.from({ length: 5 }, () => post()));
    expect(responses.map((r) => r.statusCode).sort()).toEqual([201, 409, 409, 409, 409]);
    // Hold the writer lock while starting a competing submission.
    const writer = await db.pool.connect();
    try {
      await writer.query("BEGIN");
      await writer.query("SELECT * FROM match_state FOR UPDATE");
      const pending = post(2, b.headers).then((r) => r.statusCode);
      await vi.waitFor(async () => {
        const waiting = await writer.query(
          "SELECT 1 FROM pg_stat_activity WHERE pg_backend_pid() = ANY(pg_blocking_pids(pid))",
        );
        expect(waiting.rowCount).toBeGreaterThan(0);
      });
      await writer.query(`INSERT INTO balls(match_id,seq,cycle,innings,"over",delivery_in_over,legal_balls_in_over,is_legal,batter_id,bowler_id,runs_bat,extras_type,extras_runs)
VALUES ('demo',2,1,1,2,1,0,false,1,12,0,'wide',1)`);
      await writer.query("UPDATE match_state SET last_seq=2");
      await writer.query("COMMIT");
      expect(await pending).toBe(409);
    } finally {
      writer.release(true);
    }
    await appendBall(db.pool, "demo", { ...delivery, over: 2, deliveryInOver: 2 });
    expect((await post(2, b.headers)).statusCode).toBe(409);
    expect((await post(3, b.headers)).statusCode).toBe(201);
  } finally {
    await app.close();
    await db.close();
  }
});
