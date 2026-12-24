import { it, expect } from "vitest";
import { stats, type Intent } from "../src/modules/ask/stats";
import { appendBall } from "../src/modules/balls/repo";
import { createTestDatabase } from "./helpers/db";
import { delivery } from "./helpers/predictions";
it("scopes every catalog query, reports ties, counts extras and excludes run-outs from bowling", async () => {
  const db = await createTestDatabase();
  try {
    const read = (intent: Intent, params = {}) => stats(db.pool, "demo", { intent, params });
    expect(await read("score")).toBeNull();
    await appendBall(db.pool, "demo", { ...delivery, runsBat: 6, totalRuns: 6 });
    const batter = { id: 2, name: "Jai Suri" };
    await appendBall(db.pool, "demo", { ...delivery, batter, runsBat: 4, totalRuns: 4 });
    await appendBall(db.pool, "demo", {
      ...delivery,
      batter,
      runsBat: 2,
      totalRuns: 2,
      wicket: { kind: "run-out", playerOutId: 1 },
    });
    expect(await read("topWicketTaker")).toBeNull();
    expect(await read("lastWicket")).toMatchObject({ player: "Ari Das", kind: "run-out" });
    await appendBall(db.pool, "demo", {
      ...delivery,
      batter,
      runsBat: 0,
      totalRuns: 0,
      wicket: { kind: "caught", playerOutId: 2 },
    });
    await appendBall(db.pool, "demo", {
      ...delivery,
      runsBat: 0,
      extrasRuns: 1,
      totalRuns: 1,
      isLegal: false,
      extrasType: "wide",
    });
    expect(await read("topScorer")).toMatchObject({ value: 6, names: ["Ari Das", "Jai Suri"] });
    expect(await read("topWicketTaker")).toMatchObject({ value: 1, names: ["Ravi Lal"] });
    expect(await read("mostFours")).toMatchObject({ value: 1, names: ["Jai Suri"] });
    expect(await read("mostSixes")).toMatchObject({ value: 1, names: ["Ari Das"] });
    expect(await read("boundaries")).toMatchObject({ total: 2, fours: 1, sixes: 1 });
    expect(await read("runRate")).toMatchObject({ runRate: 19.5 });
    expect(await read("overSummary")).toMatchObject({
      over: 1,
      runs: 13,
      wickets: 2,
      legalBalls: 4,
    });
    expect(await read("overSummary", { over: 2 })).toBeNull();
    await appendBall(db.pool, "demo", { ...delivery, innings: 2 });
    expect(await read("score")).toMatchObject({ innings: 2, runs: 1 });
    expect(await read("score", { innings: 1 })).toMatchObject({
      runs: 13,
      wickets: 2,
      overs: "0.4",
    });
    await appendBall(db.pool, "demo", { ...delivery, cycle: 2 });
    expect(await read("topScorer")).toMatchObject({ cycle: 2, value: 1, names: ["Ari Das"] });
    expect(await read("lastWicket")).toBeNull();
  } finally {
    await db.close();
  }
});
