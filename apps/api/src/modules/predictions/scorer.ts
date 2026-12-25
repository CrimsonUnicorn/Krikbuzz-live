import { bucketForRuns, buckets, scorePrediction } from "@krikbuzz/shared";
import type { Pool } from "../../db/pool";
import type { BallBus } from "../../events/bus";

interface PendingOver {
  match_id: string;
  cycle: number;
  innings: number;
  over: number;
  runs: number;
  complete: boolean;
  ended: boolean;
}

// Reconcile pending overs from durable data on startup and after committed deliveries.
// The simulator cursor advances immediately on a successful chase or the last wicket.
export async function settle(db: Pool, id?: string) {
  const { rows } = await db.query<PendingOver>(
    `
WITH pending AS (
 SELECT DISTINCT match_id,cycle,innings,"over" FROM predictions
 WHERE scored_at IS NULL AND voided_at IS NULL AND ($1::text IS NULL OR match_id=$1)
)
SELECT p.*, totals.*,
 (p.cycle < s.cycle OR p.cycle < (s.sim_state->>'cycle')::int
 OR p.innings < (s.sim_state->>'innings')::int OR p.innings < last.innings) AS ended
FROM pending p JOIN match_state s USING(match_id)
LEFT JOIN balls last ON last.match_id=p.match_id AND last.seq=s.last_seq
CROSS JOIN LATERAL (
 SELECT sum(runs_bat+extras_runs)::int AS runs,bool_or(is_legal AND legal_balls_in_over=6) AS complete
 FROM balls b WHERE b.match_id=p.match_id AND b.cycle=p.cycle AND b.innings=p.innings AND b."over"=p."over"
) totals`,
    [id],
  );
  for (const p of rows) {
    if (!p.complete && !p.ended) continue;
    const key = [p.match_id, p.cycle, p.innings, p.over];
    const filter =
      'WHERE match_id=$1 AND cycle=$2 AND innings=$3 AND "over"=$4 AND scored_at IS NULL AND voided_at IS NULL';
    if (!p.complete) {
      await db.query("UPDATE predictions SET voided_at=now() " + filter, key);
      continue;
    }
    const actual = bucketForRuns(p.runs);
    const points = buckets.map((bucket) => scorePrediction(bucket, actual));
    // One atomic update per over, even if two workers recover the same pending rows.
    await db.query(
      `UPDATE predictions SET scored_at=now(),points=($5::int[])[array_position($6::text[],bucket)] ${filter}`,
      [...key, points, buckets],
    );
  }
}

export function startScorer(
  db: Pool,
  bus: BallBus,
  onLeaderboard: (id: string) => Promise<void>,
  onError: (error: unknown) => void,
  signal?: AbortSignal,
) {
  let pending = Promise.resolve();
  const unsubscribe = bus.subscribe((ball) => {
    const complete = ball.isLegal && ball.legalBallsInOver === 6;
    if (
      !complete &&
      !ball.wicket &&
      ball.deliveryInOver !== 1 &&
      !(ball.innings === 2 && ball.totalRuns)
    )
      return;
    pending = pending
      .then(async () => {
        if (signal?.aborted) return;
        await settle(db, ball.matchId);
        if (complete && !signal?.aborted) await onLeaderboard(ball.matchId);
      })
      .catch(onError);
  });
  return () => {
    unsubscribe();
    return pending;
  };
}
