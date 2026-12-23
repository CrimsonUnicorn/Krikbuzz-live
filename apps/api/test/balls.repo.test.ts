import { expect, it } from "vitest";
import { appendBall, listSince, getLatestSeq } from "../src/modules/balls/repo";
import { createTestDatabase } from "./helpers/db";
it("serializes concurrent appends, rolls back failed inserts and replays in seq order", async () => {
  const db = await createTestDatabase();
  try {
    const b = {
      cycle: 1,
      innings: 1,
      over: 1,
      deliveryInOver: 1,
      legalBallsInOver: 1,
      isLegal: true,
      batter: { id: 1, name: "Ari Das" },
      bowler: { id: 12, name: "Ravi Lal" },
      runsBat: 1,
      extrasType: null,
      extrasRuns: 0,
      totalRuns: 1,
      wicket: null,
    };
    const append = () => appendBall(db.pool, "demo", b);
    const balls = await Promise.all(Array.from({ length: 25 }, append));
    await expect(appendBall(db.pool, "demo", { ...b, over: 0 })).rejects.toMatchObject({
      code: "23514",
    });
    balls.push(await append());
    expect(await getLatestSeq(db.pool, "demo")).toBe(26);
    balls.sort((a, b) => a.seq - b.seq);
    expect(balls.map((b) => b.seq)).toEqual(Array.from({ length: 26 }, (_, i) => i + 1));
    expect(await listSince(db.pool, "demo", 0)).toEqual(balls);
    expect(await listSince(db.pool, "demo", 5, 3)).toEqual(balls.slice(5, 8));
  } finally {
    await db.close();
  }
});
