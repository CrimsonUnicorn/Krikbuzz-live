import { it, expect } from "vitest";
import type { Ball } from "@krikbuzz/shared";
import { attachLines, emptyFeed, feedReducer, socketUrl } from "./feedReducer";
function ball(seq: number, cycle = 1): Ball {
  return {
    type: "ball",
    seq,
    cycle,
    matchId: "demo",
    createdAt: "2026-12-25T00:00:00.000Z",
    innings: 1,
    over: 1,
    deliveryInOver: 1,
    legalBallsInOver: 1,
    isLegal: true,
    batter: { id: 1, name: "Ari Das" },
    bowler: { id: 12, name: "Ravi Lal" },
    runsBat: 1,
    extrasRuns: 0,
    totalRuns: 1,
    extrasType: null,
    wicket: null,
  };
}
it("reconnects at the last contiguous sequence and flushes gaps without duplicates", () => {
  const first = feedReducer(emptyFeed(), [ball(1), ball(3), ball(1)]);
  expect(socketUrl("ws://localhost", "a b", first.cursor)).toBe(
    "ws://localhost/ws?matchId=a+b&since=1",
  );
  const next = feedReducer(first, [ball(3), ball(2)]);
  expect(next.balls.map((b) => b.seq)).toEqual([1, 2, 3]);
  expect(next.pending.size).toBe(0);
  expect(first.balls).toHaveLength(1);
});
it("drops completed cycles without resetting sequence", () => {
  const feed = feedReducer(emptyFeed(), [ball(1), ball(2, 2), ball(3, 2)]);
  expect(feed.balls).toEqual([ball(2, 2), ball(3, 2)]);
  expect(feed.cursor).toBe(3);
});
it("renders balls first and attaches delayed commentary by sequence without advancing replay", () => {
  const feed = feedReducer(emptyFeed(), [ball(1), ball(2)]);
  expect(feed.balls[0]?.commentary).toBeUndefined();
  const line = { text: "A dot ball.", source: "llm" as const };
  const live = attachLines(feed, new Map([[2, line]]));
  const backfill = attachLines(
    live,
    new Map([
      [1, line],
      [2, { ...line, text: "Old" }],
      [3, line],
    ]),
  );
  expect(backfill.cursor).toBe(2);
  expect(backfill.balls.map((b) => b.commentary)).toEqual([line, line]);
  expect(feed.balls[1]?.commentary).toBeUndefined();
  expect(feedReducer(emptyFeed(), [{ ...ball(1), commentary: line }]).balls[0]?.commentary).toEqual(
    line,
  );
});
