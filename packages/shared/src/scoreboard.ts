import { z } from "zod";
import type { Delivery, Scoreboard } from "./types";

const count = z.int().nonnegative();
const player = z.object({ id: z.int().positive(), name: z.string().min(1) });
export const scoreboardSchema = z.object({
  cycle: z.int().positive(),
  innings: z.int().positive(),
  runs: count,
  wickets: count,
  deliveries: count,
  legalBalls: count,
  overs: z.string().regex(/^\d+\.[0-5]$/),
  runRate: z.number().nonnegative(),
  batters: z.record(z.string(), player.extend({ runs: count, balls: count, out: z.boolean() })),
  bowlers: z.record(z.string(), player.extend({ runs: count, legalBalls: count, wickets: count })),
}) satisfies z.ZodType<Scoreboard>;

export function emptyScoreboard(cycle = 1, innings = 1): Scoreboard {
  return {
    cycle,
    innings,
    runs: 0,
    wickets: 0,
    deliveries: 0,
    legalBalls: 0,
    overs: "0.0",
    runRate: 0,
    batters: {},
    bowlers: {},
  };
}

// Fold ordered deliveries from a single match. A new innings starts a fresh score.
export function addDelivery(previous: Scoreboard, b: Delivery): Scoreboard {
  const s =
    previous.cycle === b.cycle && previous.innings === b.innings
      ? previous
      : emptyScoreboard(b.cycle, b.innings);
  const runs = s.runs + b.totalRuns;
  const legalBalls = s.legalBalls + Number(b.isLegal);
  const batters = { ...s.batters };
  const batter = batters[b.batter.id] ?? { ...b.batter, runs: 0, balls: 0, out: false };
  batters[batter.id] = {
    ...batter,
    runs: batter.runs + b.runsBat,
    balls: batter.balls + Number(b.extrasType !== "wide"),
  };
  if (b.wicket) {
    const out = batters[b.wicket.playerOutId];
    if (out) batters[out.id] = { ...out, out: true };
  }
  const bowler = s.bowlers[b.bowler.id] ?? { ...b.bowler, runs: 0, legalBalls: 0, wickets: 0 };
  const conceded = b.extrasType?.endsWith("bye") ? Number(!b.isLegal) : b.extrasRuns;
  return {
    ...s,
    runs,
    legalBalls,
    deliveries: s.deliveries + 1,
    wickets: s.wickets + Number(!!b.wicket),
    overs: Math.floor(legalBalls / 6) + "." + (legalBalls % 6),
    runRate: legalBalls ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0,
    batters,
    bowlers: {
      ...s.bowlers,
      [bowler.id]: {
        ...bowler,
        runs: bowler.runs + b.runsBat + conceded,
        legalBalls: bowler.legalBalls + Number(b.isLegal),
        wickets: bowler.wickets + Number(!!b.wicket && b.wicket.kind !== "run-out"),
      },
    },
  };
}
export function computeScoreboard(balls: readonly Delivery[]): Scoreboard {
  return balls.reduce(addDelivery, emptyScoreboard());
}
