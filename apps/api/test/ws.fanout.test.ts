import { expect, it, vi } from "vitest";
import { fixture, connected, collect } from "./helpers/ws";
import { createRunner } from "../src/modules/simulator/runner";
import { heartbeat } from "../src/modules/realtime/fanout";

it("fans out committed balls to the correct room and removes dead and slow clients", async () => {
  const { db, open, hub, bus, close } = await fixture();
  const runner = createRunner(db.pool, 100, bus);
  try {
    const sockets = Array.from({ length: 4 }, () => open());
    await Promise.all(sockets.map(connected));
    const silent = open(undefined, undefined, false);
    sockets.push(silent);
    const feeds = sockets.map(collect);
    await connected(silent);
    const first = await runner.step();
    await vi.waitFor(() => expect(feeds.map((f) => f.sequences())).toEqual(sockets.map(() => [1])));
    bus.publish({ ...first, matchId: "another", seq: 2 });
    expect(hub.metrics).toEqual({ connections: 5, sent: 5 });
    const clients = Array.from(hub.rooms.get("demo")!);
    const slow = clients[0]!;
    vi.spyOn(slow.socket, "bufferedAmount", "get").mockReturnValue(2 ** 21);
    await runner.step();
    await vi.waitFor(() => expect(hub.metrics).toEqual({ connections: 4, sent: 9 }));
    heartbeat(hub);
    await vi.waitFor(() => expect(clients.slice(1, 4).every((c) => c.alive)).toBe(true));
    expect(clients[4]!.alive).toBe(false);
    heartbeat(hub);
    await vi.waitFor(() => expect(hub.metrics.connections).toBe(3));
    await runner.step();
    await vi.waitFor(() =>
      expect(feeds.filter((f) => f.sequences().length === 3).map((f) => f.sequences())).toEqual([
        [1, 2, 3],
        [1, 2, 3],
        [1, 2, 3],
      ]),
    );
  } finally {
    await close();
  }
});
