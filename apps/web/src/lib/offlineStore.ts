import { ballSchema, scoreboardSchema } from "@krikbuzz/shared";
import type { Match } from "./api";
import type { Feed } from "./feedReducer";

type Snapshot = Omit<Feed, "pending"> & { match: Match; savedAt: number };
const prefix = "krikbuzz:scorecard:v1:";
const maxBalls = 200;
const cachedBall = ballSchema.strip();

export function readScorecard(
  id: string,
  storage?: Pick<Storage, "getItem">,
): Snapshot | undefined {
  try {
    const saved = (storage ?? localStorage).getItem(prefix + id);
    if (!saved) return;
    const data = JSON.parse(saved);
    const { cursor, match, savedAt } = data;
    if (
      match?.id !== id ||
      typeof match.title !== "string" ||
      typeof match.status !== "string" ||
      !Number.isSafeInteger(cursor) ||
      cursor < 0 ||
      !Number.isSafeInteger(savedAt) ||
      savedAt <= 0 ||
      !Number.isFinite(new Date(savedAt).getTime()) ||
      !Array.isArray(data.balls) ||
      data.balls.length > maxBalls
    )
      return;
    const score = scoreboardSchema.parse(data.score);
    const first = data.first === undefined ? undefined : scoreboardSchema.parse(data.first);
    const balls = data.balls.map((ball: unknown) => ballSchema.parse(ball)) as Snapshot["balls"];
    if (
      balls.some(
        (ball, index) =>
          ball.matchId !== id ||
          ball.cycle !== score.cycle ||
          ball.seq !== cursor - balls.length + index + 1,
      ) ||
      (first && (first.cycle !== score.cycle || first.innings !== 1 || score.innings !== 2))
    )
      return;
    return { match, savedAt, cursor, score, first, balls };
  } catch {
    return undefined;
  }
}

export function saveScorecard(match: Match, feed: Feed, storage?: Pick<Storage, "setItem">) {
  const savedAt = Date.now();
  try {
    const { cursor, score, first } = feed;
    const balls = feed.balls.slice(-maxBalls).map((ball) => cachedBall.parse(ball));
    const snapshot: Snapshot = { match, savedAt, cursor, score, first, balls };
    (storage ?? localStorage).setItem(prefix + match.id, JSON.stringify(snapshot));
  } catch {
    // The current scorecard remains available in memory when browser storage is unavailable.
  }
  return savedAt;
}
