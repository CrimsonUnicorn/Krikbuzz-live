import { expect, it } from "vitest";
import { appendBall } from "../src/modules/balls/repo";
import { settle } from "../src/modules/predictions/scorer";
import { createTestDatabase } from "./helpers/db";
import { delivery } from "./helpers/predictions";

it("recovers completed overs including extras, scores once and voids abandoned overs", async () => {
  const db = await createTestDatabase();
  try {
    const pool = db.pool;
    await pool.query(`INSERT INTO users(email,name,password_hash) VALUES ('a','A','unused');
INSERT INTO predictions(user_id,match_id,cycle,innings,"over",bucket)
SELECT id,'demo',1,1,n,'6-10' FROM users CROSS JOIN generate_series(2,4) n`);
    for (let i = 1; i <= 5; i++)
      await appendBall(pool, "demo", {
        ...delivery,
        over: 2,
        deliveryInOver: i,
        legalBallsInOver: i,
      });
    await appendBall(pool, "demo", {
      ...delivery,
      over: 2,
      deliveryInOver: 6,
      legalBallsInOver: 5,
      runsBat: 0,
      extrasRuns: 1,
      isLegal: false,
      extrasType: "wide",
    });
    const read = async () =>
      (await pool.query('SELECT points,scored_at,voided_at FROM predictions ORDER BY "over"')).rows;
    await settle(pool);
    expect((await read())[0].points).toBeNull();
    await appendBall(pool, "demo", {
      ...delivery,
      over: 2,
      deliveryInOver: 7,
      legalBallsInOver: 6,
      runsBat: 0,
      totalRuns: 0,
    });
    await appendBall(pool, "demo", { ...delivery, over: 3 });
    await pool.query(`UPDATE match_state SET sim_state='{"cycle":1,"innings":2}'`);
    await Promise.all([settle(pool), settle(pool)]);
    const result = await read();
    expect(result[0]).toMatchObject({ points: 10, voided_at: null, scored_at: expect.any(Date) });
    for (const row of result.slice(1))
      expect(row).toMatchObject({ points: null, voided_at: expect.any(Date) });
    await settle(pool);
    expect(await read()).toEqual(result);
  } finally {
    await db.close();
  }
});
