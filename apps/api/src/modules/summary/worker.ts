import type { Pool } from "../../db/pool";
import type { BallBus, MatchBus } from "../../events/bus";
import { listSince } from "../balls/repo";
import type { LlmClient } from "../llm/client";
import { describeInnings } from "./highlights";
import { pendingSummaries, saveSummary } from "./repo";

export function summaryWorker(
  db: Pool,
  matchId: string,
  bus: BallBus,
  publish: MatchBus["publish"],
  llm: LlmClient | undefined,
  onError: (error: unknown) => void,
  signal?: AbortSignal,
) {
  const queued = new Set<number | undefined>();
  let pending: Promise<void> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let closing = false;
  const stopped = () => closing || signal?.aborted;

  async function drain() {
    for (const cycle of queued) {
      if (stopped()) return;
      queued.delete(cycle);
      try {
        for (const innings of await pendingSummaries(db, matchId, cycle)) {
          if (stopped()) return;
          const balls = (await listSince(db, matchId, 0, undefined, innings.cycle)).filter(
            (ball) => ball.innings === innings.innings,
          );
          if (!balls.length) throw new Error("Missing innings deliveries");
          const highlights = await describeInnings(balls, cycle === undefined ? undefined : llm);
          if (stopped()) return;
          const summary = { ...innings, highlights };
          if (await saveSummary(db, matchId, summary))
            publish({ type: "summary", matchId, ...summary });
        }
      } catch (error) {
        queued.add(cycle);
        throw error;
      }
    }
  }
  function run() {
    if (stopped() || pending || retry || !queued.size) return;
    pending = Promise.resolve()
      .then(drain)
      .catch((error) => {
        onError(error);
        if (!stopped())
          retry = setTimeout(() => {
            retry = undefined;
            run();
          }, 1000);
      })
      .finally(() => {
        pending = undefined;
        run();
      });
  }
  function enqueue(cycle?: number) {
    if (stopped()) return;
    queued.add(cycle);
    run();
  }
  const unsubscribe = bus.subscribe((ball) => {
    if (ball.matchId === matchId) enqueue(ball.cycle);
  });
  return {
    recover: () => enqueue(),
    async stop() {
      closing = true;
      unsubscribe();
      clearTimeout(retry);
      await pending;
    },
  };
}
