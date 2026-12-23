import { expect, it } from "vitest";
import {
  computeScoreboard,
  addDelivery,
  emptyScoreboard,
  type Delivery,
  type Extras,
} from "../src";

function ball(extrasType: Extras | null = null, extrasRuns = 0, runsBat = 0): Delivery {
  const isLegal = extrasType !== "wide" && !extrasType?.startsWith("no-ball");
  return {
    cycle: 1,
    innings: 1,
    over: 1,
    deliveryInOver: 1,
    legalBallsInOver: Number(isLegal),
    isLegal,
    batter: { id: 1, name: "Ada" },
    bowler: { id: 2, name: "Ben" },
    runsBat,
    extrasType,
    extrasRuns,
    totalRuns: runsBat + extrasRuns,
    wicket: null,
  };
}
it("counts penalties, byes and run-outs independently of legal balls", () => {
  const balls = [
    ball("wide", 3),
    ball("no-ball", 1, 4),
    ball("no-ball-bye", 3),
    ball("no-ball-leg-bye", 2),
    ball("bye", 2),
    ball("leg-bye", 1),
    ball(),
    ball(),
    ball(),
    ball("wide", 1),
    ball(),
  ];
  balls[9]!.wicket = { kind: "run-out", playerOutId: 1 };
  let score = emptyScoreboard();
  balls.forEach((b, i) => {
    score = addDelivery(score, b);
    expect(score).toEqual(computeScoreboard(balls.slice(0, i + 1)));
    if (i < 4) expect(score.runRate).toBe(0);
    if (i === 9) expect(score.overs).toBe("0.5");
  });
  expect(score).toMatchObject({
    runs: 17,
    runRate: 17,
    overs: "1.0",
    deliveries: 11,
    wickets: 1,
    batters: { 1: { runs: 4, out: true } },
    bowlers: { 2: { runs: 11, wickets: 0 } },
  });
});
it("formats maidens, rounds rates and resets innings and cycles", () => {
  const balls = Array.from({ length: 120 }, () => ball());
  for (const [n, overs] of [
    [1, "0.1"],
    [6, "1.0"],
    [75, "12.3"],
    [120, "20.0"],
  ] as const)
    expect(computeScoreboard(balls.slice(0, n))).toMatchObject({ overs, runs: 0 });
  balls[0] = ball(null, 0, 2);
  balls[6]!.wicket = { kind: "caught", playerOutId: 1 };
  expect(computeScoreboard(balls.slice(0, 7))).toMatchObject({
    runRate: 1.71,
    bowlers: { 2: { wickets: 1 } },
  });
  for (const next of [{ innings: 2 }, { cycle: 2 }])
    expect(computeScoreboard([...balls, { ...ball(), ...next }])).toMatchObject({
      runs: 0,
      overs: "0.1",
      wickets: 0,
    });
});
