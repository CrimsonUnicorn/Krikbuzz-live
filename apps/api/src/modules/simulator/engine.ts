import type { Delivery, Player, Extras } from "@krikbuzz/shared";
export type Squads = [Player[], Player[]];
export function initialState(seed: number, cycle = 1, innings = 1, target = 0) {
  return {
    seed,
    cycle,
    innings,
    target,
    runs: 0,
    wickets: 0,
    legal: 0,
    delivery: 0,
    striker: 0,
    partner: 1,
    freeHit: false,
  };
}
export type State = ReturnType<typeof initialState>;

export function nextBall(s: State, squads: Squads): { ball: Delivery; state: State } {
  const batting = squads[s.innings === 1 ? 0 : 1];
  const fielding = squads[s.innings === 1 ? 1 : 0];
  const over = Math.floor(s.legal / 6) + 1;
  const batter = batting[s.striker]!;
  // Rotate five bowlers in order, each bowling at most four complete overs.
  const bowler = fielding[10 - ((over - 1) % 5)]!;
  const seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0;
  const roll = (seed / 2 ** 32) * 100;
  let extrasType: Extras | null = null;
  let extrasRuns = 0;
  let runsBat = 0;
  let wicket: Delivery["wicket"] = null;
  if (roll < 4) {
    extrasType = "wide";
    extrasRuns = roll < 0.4 ? 2 : 1;
  } else if (roll < 6) {
    extrasType = "no-ball";
    extrasRuns = 1;
    runsBat = roll < 5 ? 0 : 1;
  } else if (roll < 9) {
    extrasType = roll < 7 ? "bye" : "leg-bye";
    extrasRuns = 1;
  } else if (roll < 14) {
    if (!s.freeHit) wicket = { kind: roll < 10 ? "bowled" : "caught", playerOutId: batter.id };
  } else if (roll >= 42) {
    runsBat = roll < 74 ? 1 : roll < 83 ? 2 : roll < 84 ? 3 : roll < 94 ? 4 : roll < 95 ? 5 : 6;
  }
  const isLegal = extrasType !== "wide" && extrasType !== "no-ball";
  const legalBallsInOver = (s.legal % 6) + Number(isLegal);
  const deliveryInOver = s.delivery + 1;
  const totalRuns = runsBat + extrasRuns;
  const ball: Delivery = {
    cycle: s.cycle,
    innings: s.innings,
    over,
    deliveryInOver,
    legalBallsInOver,
    isLegal,
    batter,
    bowler,
    runsBat,
    extrasType,
    extrasRuns,
    totalRuns,
    wicket,
  };
  const state = {
    ...s,
    seed,
    runs: s.runs + totalRuns,
    wickets: s.wickets + Number(!!wicket),
    legal: s.legal + Number(isLegal),
    delivery: legalBallsInOver === 6 ? 0 : deliveryInOver,
    freeHit: extrasType === "no-ball" || (!isLegal && s.freeHit),
  };
  if (state.wickets === 10 || state.legal === 120 || (s.target > 0 && state.runs >= s.target)) {
    return {
      ball,
      state:
        s.innings === 1
          ? initialState(seed, s.cycle, 2, state.runs + 1)
          : initialState(seed, s.cycle + 1),
    };
  }
  if (wicket) state.striker = state.wickets + 1;
  const crossed = (totalRuns - Number(!isLegal)) % 2 === 1;
  if (crossed !== (legalBallsInOver === 6))
    [state.striker, state.partner] = [state.partner, state.striker];
  return { ball, state };
}
