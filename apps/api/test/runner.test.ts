import { expect, it, vi } from "vitest";
import { createRunner } from "../src/modules/simulator/runner";
import { createTestDatabase } from "./helpers/db";
import { getLatestSeq, listSince } from "../src/modules/balls/repo";
it("ticks once per interval, publishes committed balls and resumes after restart and loop", async () => {
  const db = await createTestDatabase();
  const runner = createRunner(db.pool, 100);
  try {
    const commits: Promise<number | undefined>[] = [];
    runner.bus.subscribe(() => commits.push(getLatestSeq(db.pool, "demo")));
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    runner.start();
    runner.start();
    await vi.advanceTimersByTimeAsync(100);
    await runner.stop();
    await vi.advanceTimersByTimeAsync(500);
    vi.useRealTimers();
    expect(await Promise.all(commits)).toEqual([1]);
    const resumed = createRunner(db.pool, 100);
    expect(await resumed.step()).toMatchObject({ seq: 2, deliveryInOver: 2 });
    await db.pool.query(
      `UPDATE match_state SET sim_state=sim_state || '{"innings":2,"legal":119,"target":999,"seed":42}'::jsonb`,
    );
    expect(await resumed.step()).toMatchObject({
      seq: 3,
      innings: 2,
      over: 20,
      legalBallsInOver: 6,
    });
    expect(await resumed.step()).toMatchObject({
      seq: 4,
      cycle: 2,
      innings: 1,
      over: 1,
      deliveryInOver: 1,
    });
    expect((await listSince(db.pool, "demo", 0)).map((b) => b.seq)).toEqual([1, 2, 3, 4]);
  } finally {
    vi.useRealTimers();
    await runner.stop();
    await db.close();
  }
});
