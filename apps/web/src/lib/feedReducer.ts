import { addDelivery, emptyScoreboard, type Ball, type Scoreboard } from "@krikbuzz/shared";
export interface Line {
  text: string;
  source: "llm" | "template";
}
export interface Delivery extends Ball {
  commentary?: Line;
}
export interface Feed {
  cursor: number;
  balls: Delivery[];
  pending: Map<number, Delivery>;
  score: Scoreboard;
  first?: Scoreboard;
}
export function emptyFeed(): Feed {
  return { cursor: 0, balls: [], pending: new Map(), score: emptyScoreboard() };
}
export function feedReducer(state: Feed, batch: Delivery[]): Feed {
  const pending = new Map(state.pending);
  for (const ball of batch) if (ball.seq > state.cursor) pending.set(ball.seq, ball);
  let cursor = state.cursor;
  let balls = state.balls.slice();
  let { score, first } = state;
  while (pending.has(cursor + 1)) {
    const ball = pending.get(++cursor)!;
    pending.delete(cursor);
    if (score.cycle !== ball.cycle) {
      balls = [];
      first = undefined;
    } else if (ball.innings === 2 && score.innings === 1 && score.deliveries) {
      first = score;
    }
    score = addDelivery(score, ball);
    balls.push(ball);
  }
  return { cursor, balls, pending, score, first };
}
// Commentary never advances the sequence cursor. A late HTTP response can fill
// gaps, but must not overwrite an event already attached to a newer snapshot.
export function attachLines(feed: Feed, lines: Map<number, Line>): Feed {
  const balls = feed.balls.map((ball) => {
    const line = lines.get(ball.seq);
    return line && !ball.commentary ? { ...ball, commentary: line } : ball;
  });
  return { ...feed, balls };
}
export function socketUrl(base: string, id: string, cursor: number) {
  return base + "/ws?" + new URLSearchParams({ matchId: id, since: String(cursor) });
}
