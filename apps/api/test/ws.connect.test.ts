import { once } from "node:events";
import { expect, it, vi } from "vitest";
import { connected, fixture } from "./helpers/ws";
it("accepts spectators, isolates the upgrade path and checks origins and parameters", async () => {
  const { open, hub, close } = await fixture();
  try {
    for (const query of [
      "",
      "matchId=missing",
      "matchId=demo&since=-1",
      "matchId=demo&since=2.5",
      "matchId=demo&since=0&since=1",
      "matchId=demo&since=9007199254740992",
    ]) {
      expect((await once(open("/ws?" + query), "close"))[0]).toBe(1008);
    }
    await expect(connected(open("/other"))).rejects.toThrow("404");
    await expect(connected(open(undefined, "https://invalid.example"))).rejects.toThrow("403");
    const ws = open(undefined, "http://localhost:3000");
    await connected(ws);
    expect(hub.rooms.get("demo")?.size).toBe(1);
    ws.send("write");
    expect((await once(ws, "close"))[0]).toBe(1008);
    await vi.waitFor(() => expect(hub.rooms.size).toBe(0));
  } finally {
    await close();
  }
});

it("closes when an incoming message exceeds the 1 KiB limit", async () => {
  const { open, close } = await fixture();
  try {
    const ws = open();
    await connected(ws);
    const closed = once(ws, "close");
    ws.send("x".repeat(1025));
    expect((await closed)[0]).toBe(1009);
  } finally {
    await close();
  }
});
