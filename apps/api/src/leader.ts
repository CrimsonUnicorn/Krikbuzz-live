import { setTimeout as sleep } from "node:timers/promises";
import type { PoolClient } from "pg";
import type { Pool } from "./db/pool";

const pollMs = 250;
const lock = `SELECT pg_try_advisory_lock(727002, hashtext(current_schema())) AS acquired`;

export function startElection(
  db: Pool,
  run: (session: PoolClient, signal: AbortSignal) => Promise<() => Promise<void>>,
  onError: (error: unknown) => void,
) {
  const shutdown = new AbortController();
  async function attempt() {
    const session = await db.connect();
    const lost = new AbortController();
    const signal = AbortSignal.any([lost.signal, shutdown.signal]);
    const onDisconnect = (error: Error) => lost.abort(error);
    let stop: (() => Promise<void>) | undefined;
    let acquired = false;
    session.on("error", onDisconnect);
    try {
      if (signal.aborted) return;
      const query = { text: lock, query_timeout: 2000 };
      acquired = (await session.query<{ acquired: boolean }>(query)).rows[0]!.acquired;
      if (!acquired || signal.aborted) return;
      stop = await run(session, signal);
      while (!signal.aborted) {
        await sleep(1000, undefined, { signal });
        const heartbeat = { text: "SELECT 1", query_timeout: 2000 };
        await session.query(heartbeat);
      }
    } catch (error) {
      if (!signal.aborted) lost.abort(error);
      if (!shutdown.signal.aborted) onError(lost.signal.reason ?? error);
    } finally {
      const released = lost.signal.aborted;
      // Discard an unresponsive connection before draining work that may be waiting for it.
      if (released) session.release(true);
      try {
        await stop?.();
      } finally {
        session.off("error", onDisconnect);
        if (!released) session.release(acquired || lost.signal.aborted);
      }
      if (released && acquired)
        await sleep(1000, undefined, { signal: shutdown.signal }).catch(() => undefined);
    }
  }

  const pending = (async () => {
    while (!shutdown.signal.aborted) {
      await attempt().catch(onError);
      await sleep(pollMs, undefined, { signal: shutdown.signal }).catch(() => undefined);
    }
  })();
  return () => {
    shutdown.abort();
    return pending;
  };
}
