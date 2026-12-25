import type { Pool } from "../../db/pool";
import type { BallBus, MatchBus } from "../../events/bus";
import { getLatestSeq, listSince } from "../balls/repo";
import type { LlmClient } from "../llm/client";
import { describeBall } from "./prompt";

const capacity = 8;
// The delivery log is the durable queue. Only its newest eight entries qualify for AI.
// Keep one batch in memory and write older entries as templates before moving on.
export function commentaryWorker(
  db: Pool,
  matchId: string,
  bus: BallBus,
  publish: MatchBus["publish"],
  llm: LlmClient | undefined,
  onError: (error: unknown) => void,
  timeoutMs = 1500,
  signal?: AbortSignal,
) {
  let cursor: number | undefined;
  let through = 0;
  let pending: Promise<void> | undefined;
  let closing = false;
  let retry: ReturnType<typeof setTimeout> | undefined;
  async function drain() {
    if (cursor === undefined) {
      const result = await db.query<{ seq: number }>(
        `SELECT coalesce(min(b.seq)-1,$2::int) AS seq FROM balls b
LEFT JOIN ball_commentary c USING(match_id,seq)
WHERE b.match_id=$1 AND b.seq<=$2 AND c.seq IS NULL`,
        [matchId, through],
      );
      cursor = result.rows[0]!.seq;
    }
    while (cursor < through && !signal?.aborted) {
      const batch = await listSince(db, matchId, cursor, capacity, undefined, through);
      if (!batch.length) throw new Error("Missing commentary delivery");
      for (const ball of batch) {
        if (signal?.aborted) return;
        const line = await describeBall(
          ball,
          closing || through - ball.seq >= capacity ? undefined : llm,
          timeoutMs,
        );
        if (signal?.aborted) return;
        const saved = await db.query(
          "INSERT INTO ball_commentary(match_id,seq,text,source) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING",
          [matchId, ball.seq, line.text, line.source],
        );
        cursor = ball.seq;
        if (saved.rowCount && !signal?.aborted)
          publish({ type: "commentary", matchId, ballSeq: ball.seq, ...line });
      }
    }
  }
  function enqueue(seq: number) {
    through = Math.max(through, seq);
    if (pending || retry || !through || signal?.aborted) return;
    pending = Promise.resolve()
      .then(drain)
      .catch((error) => {
        onError(error);
        if (!closing)
          retry = setTimeout(() => {
            retry = undefined;
            enqueue(through);
          }, 1000);
      })
      .finally(() => {
        pending = undefined;
        if (!closing && cursor !== undefined && cursor < through) enqueue(through);
      });
  }
  const unsubscribe = bus.subscribe((ball) => {
    if (ball.matchId === matchId) enqueue(ball.seq);
  });
  return {
    async recover() {
      enqueue((await getLatestSeq(db, matchId)) ?? 0);
    },
    async stop() {
      closing = true;
      unsubscribe();
      clearTimeout(retry);
      await pending;
    },
  };
}
