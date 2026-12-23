import { it, expect } from "vitest";
import { initialState, nextBall, type Squads } from "../src/modules/simulator/engine";
import { addDelivery, emptyScoreboard, computeScoreboard, type Delivery } from "@krikbuzz/shared";
const team = (start: number) =>
  Array.from({ length: 11 }, (_, i) => ({ id: start + i, name: String(start + i) }));
const squads: Squads = [team(1), team(12)];
it("repeats seeded matches and maintains T20 invariants through loops", () => {
  let state = initialState(42);
  const seen = new Set();
  let balls: Delivery[] = [];
  for (let i = 0; i < 10000 && state.cycle <= 30; i++) {
    const { ball, state: next } = nextBall(state, squads);
    if (i < 250) expect(nextBall(state, squads)).toEqual({ ball, state: next });
    balls.push(ball);
    seen.add(ball.extrasType);
    const legal = balls.filter((b) => b.isLegal).length;
    const overBalls = balls.filter((b) => b.over === ball.over);
    expect(ball.deliveryInOver).toBe(overBalls.length);
    expect(ball.legalBallsInOver).toBe(overBalls.filter((b) => b.isLegal).length);
    expect(ball.over).toBe(Math.floor((legal - Number(ball.isLegal)) / 6) + 1);
    if (state.freeHit) expect(ball.wicket).toBeNull();
    const end = next.innings !== state.innings;
    const score = state.runs + ball.totalRuns;
    expect(end).toBe(
      legal === 120 ||
        state.wickets + Number(!!ball.wicket) === 10 ||
        (state.innings === 2 && score >= state.target),
    );
    if (end) {
      const board = computeScoreboard(balls);
      expect(board.runs).toBe(score);
      expect(Object.values(board.bowlers).every((b) => b.legalBalls <= 24)).toBe(true);
      if (next.innings === 2) expect(next.target).toBe(score + 1);
      balls = [];
    } else {
      const swap =
        ((ball.totalRuns - Number(!ball.isLegal)) % 2 === 1) !== (ball.legalBallsInOver === 6);
      expect(next.striker).toBe(
        swap ? state.partner : ball.wicket ? state.wickets + 2 : state.striker,
      );
    }
    state = next;
  }
  expect(state.cycle).toBe(31);
  expect(seen).toEqual(new Set([null, "wide", "no-ball", "bye", "leg-bye"]));
});

it("matches a fresh scoreboard at every prefix across innings and cycles", () => {
  let state = initialState(17);
  let score = emptyScoreboard();
  const history: Delivery[] = [];
  for (let i = 0; i < 500; i++) {
    const { ball, state: next } = nextBall(state, squads);
    history.push(ball);
    score = addDelivery(score, ball);
    expect(score).toEqual(computeScoreboard(history));
    expect(score.runs).toBe(state.runs + ball.totalRuns);
    expect(score.wickets).toBe(state.wickets + Number(!!ball.wicket));
    expect(score.legalBalls).toBe(state.legal + Number(ball.isLegal));
    state = next;
  }
});
