import { expect, it } from "vitest";
import type { Ball } from "@krikbuzz/shared";
import { emptyFeed, feedReducer, socketUrl } from "./feedReducer";
import { readScorecard, saveScorecard } from "./offlineStore";

const match = { id: "demo", title: "Coastal Kites vs Valley Foxes", status: "live" };

function ball(seq: number): Ball {
  const innings = seq <= 120 ? 1 : 2;
  const delivery = (seq - 1) % 120;
  const legal = (delivery % 6) + 1;
  return {
    type: "ball",
    matchId: "demo",
    seq,
    cycle: 1,
    innings,
    createdAt: "2026-12-25T00:00:00.000Z",
    over: Math.floor(delivery / 6) + 1,
    deliveryInOver: legal,
    legalBallsInOver: legal,
    isLegal: true,
    batter: { id: 1, name: "Ari Das" },
    bowler: { id: 12, name: "Ravi Lal" },
    runsBat: 1,
    totalRuns: 1,
    extrasRuns: 0,
    extrasType: null,
    wicket: null,
  };
}

it("keeps full scores and the replay cursor while limiting cached deliveries", () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
  const original = feedReducer(
    emptyFeed(),
    Array.from({ length: 215 }, (_, i) => ball(i + 1)),
  );
  const savedAt = saveScorecard(match, original, storage);
  const snapshot = readScorecard("demo", storage)!;
  expect(snapshot.savedAt).toBe(savedAt);
  expect(snapshot.balls).toHaveLength(200);
  expect(snapshot.balls[0]?.seq).toBe(16);
  expect(snapshot.first?.runs).toBe(120);
  expect(snapshot.score.runs).toBe(95);
  expect(socketUrl("ws://localhost", "demo", snapshot.cursor)).toContain("since=215");
  expect(readScorecard("other", storage)).toBeUndefined();

  const restored = { ...emptyFeed(), ...snapshot };
  const resumed = feedReducer(restored, [ball(215), ball(217), ball(216)]);
  expect(resumed.balls.slice(-3).map(({ seq }) => seq)).toEqual([215, 216, 217]);
  expect(resumed.first).toEqual(snapshot.first);
  expect(resumed.score.runs).toBe(97);
  const reset = feedReducer(resumed, [{ ...ball(218), cycle: 2, innings: 1 }]);
  expect(reset.balls.map(({ seq }) => seq)).toEqual([218]);
  expect(reset.first).toBeUndefined();
  expect(reset.score.runs).toBe(1);
});

it("ignores corrupted data and tolerates unavailable browser storage", () => {
  expect(readScorecard("demo", { getItem: () => "{" })).toBeUndefined();
  const blocked = () => {
    throw new Error("Storage unavailable");
  };
  expect(readScorecard("demo", { getItem: blocked })).toBeUndefined();
  expect(() => saveScorecard(match, emptyFeed(), { setItem: blocked })).not.toThrow();
});
