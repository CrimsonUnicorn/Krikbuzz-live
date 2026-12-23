import { it, expect, vi } from "vitest";
import { once } from "node:events";
import { fixture, collect, connected } from "./helpers/ws";
import { createRunner } from "../src/modules/simulator/runner";
import * as repo from "../src/modules/balls/repo";

it("queues overlapping events, handles disconnect during replay and resumes without duplicates", async () => {
  const { hub, open, close, db } = await fixture();
  const runner = createRunner(db.pool, 100);
  const read = repo.listSince;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const spy = vi.spyOn(repo, "listSince").mockImplementation(async (...args) => {
    await gate;
    return read(...args);
  });
  try {
    await runner.step();
    const second = await runner.step();
    const dropped = open();
    await connected(dropped);
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    dropped.terminate();
    await once(dropped, "close");
    const ws = open("/ws?matchId=demo&since=0");
    const { frames, sequences } = collect(ws);
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    hub.broadcast(second);
    hub.broadcast({
      type: "commentary",
      matchId: "demo",
      ballSeq: 2,
      text: "line",
      source: "template",
    });
    hub.broadcast(await runner.step());
    hub.broadcast({
      type: "chat",
      matchId: "demo",
      id: "a",
      user: { id: "u", name: "fan" },
      text: "Hi",
      createdAt: second.createdAt,
    });
    expect(frames).toHaveLength(0);
    release();
    await vi.waitFor(() => expect(frames).toHaveLength(5));
    hub.broadcast({ type: "leaderboard", matchId: "demo", top: [] });
    hub.broadcast(await runner.step());
    await vi.waitFor(() => expect(sequences()).toEqual([1, 2, 3, 4]));
    expect(frames.map((f) => f.type)).toEqual([
      "ball",
      "ball",
      "commentary",
      "ball",
      "chat",
      "leaderboard",
      "ball",
    ]);
    expect(frames.filter((f) => f.type !== "ball").every((f) => !("seq" in f))).toBe(true);
    ws.terminate();
  } finally {
    release();
    spy.mockRestore();
    await close();
  }
});

it("replays long gaps across pages and respects repeated, latest and future cursors", async () => {
  const { open, db, close, hub } = await fixture();
  try {
    await db.pool
      .query(`INSERT INTO balls(match_id,seq,cycle,innings,"over",delivery_in_over,legal_balls_in_over,is_legal,batter_id,bowler_id,runs_bat,extras_runs)
 SELECT 'demo',n,n,1,1,1,1,true,1,12,0,0 FROM generate_series(1,501) n;
 UPDATE match_state SET last_seq=501,cycle=501`);
    const runner = createRunner(db.pool, 100);
    for (const since of [0, 490, 490, 504, 507]) {
      const ws = open("/ws?matchId=demo&since=" + since);
      const { sequences } = collect(ws);
      await connected(ws);
      let last;
      do {
        last = await runner.step();
        hub.broadcast(last);
      } while (last.seq <= since);
      await vi.waitFor(() =>
        expect(sequences()).toEqual(
          Array.from({ length: last.seq - since }, (_, i) => i + since + 1),
        ),
      );
      ws.close();
      await once(ws, "close");
    }
  } finally {
    await close();
  }
});
