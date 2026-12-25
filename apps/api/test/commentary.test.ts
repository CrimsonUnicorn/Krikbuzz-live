import { it, expect, vi } from "vitest";
import { buildApp } from "../src/app";
import { appendBall } from "../src/modules/balls/repo";
import { commentaryWorker } from "../src/modules/commentary/worker";
import { delivery } from "./helpers/predictions";
import { collect, connected, fixture } from "./helpers/ws";
import { testConfig } from "./helpers/app";

it("delivers balls and scores while the model hangs, then persists and broadcasts verified lines", async () => {
  const { db, hub, bus, open, close } = await fixture();
  const app = buildApp({ config: testConfig(), db: db.pool });
  const calls = vi
    .fn<() => Promise<string>>()
    .mockImplementationOnce(() => new Promise(() => {}))
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce("Invented 999 runs")
    .mockResolvedValueOnce("Ravi Lal to Ari Das: 1 run!");
  const errors = vi.fn();
  const worker = commentaryWorker(
    db.pool,
    "demo",
    bus,
    (event) => hub.broadcast(event),
    { complete: calls },
    errors,
    900,
  );
  try {
    const ws = open();
    const { frames, sequences } = collect(ws);
    await connected(ws);
    const send = async () => bus.publish(await appendBall(db.pool, "demo", delivery));
    await send();
    await vi.waitFor(() => expect(calls).toHaveBeenCalledOnce());
    const start = Date.now();
    await send();
    await send();
    await send();
    await vi.waitFor(() => expect(sequences()).toEqual([1, 2, 3, 4]));
    expect((await app.inject("/api/matches/demo")).json().scoreboard.runs).toBe(4);
    expect(Date.now() - start).toBeLessThan(900);
    expect(calls).toHaveBeenCalledOnce();
    const lines = () => frames.filter((f) => f.type === "commentary");
    await vi.waitFor(() => expect(lines()).toHaveLength(4), { timeout: 3000 });
    expect(lines().map((f) => f.ballSeq)).toEqual([1, 2, 3, 4]);
    expect(lines().map((f) => f.source)).toEqual(["template", "template", "template", "llm"]);
    for (const suffix of ["", "?limit=4"]) {
      const balls = (await app.inject("/api/matches/demo/balls" + suffix)).json().balls;
      expect(balls[2].commentary.text).not.toContain("999");
      expect(balls[3].commentary).toEqual({ text: "Ravi Lal to Ari Das: 1 run!", source: "llm" });
    }
    expect(errors).not.toHaveBeenCalled();
  } finally {
    await worker.stop();
    await app.close();
    await close();
  }
});
it("recovers a backlog, skipping AI for the oldest entries", async () => {
  const { db, hub, bus, close } = await fixture();
  const complete = vi.fn(async () => "bad\nline");
  const worker = commentaryWorker(
    db.pool,
    "demo",
    bus,
    (event) => hub.broadcast(event),
    { complete },
    console.error,
  );
  try {
    for (let i = 0; i < 11; i++) await appendBall(db.pool, "demo", delivery);
    await worker.recover();
    await vi.waitFor(async () =>
      expect(
        (await db.pool.query("SELECT * FROM ball_commentary WHERE source='template'")).rowCount,
      ).toBe(11),
    );
    expect(complete).toHaveBeenCalledTimes(8);
  } finally {
    await worker.stop();
    await close();
  }
});
