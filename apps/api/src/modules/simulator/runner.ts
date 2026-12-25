import type { Player } from "@krikbuzz/shared";
import type { PoolClient } from "pg";
import type { Pool } from "../../db/pool";
import { localBus, type BallBus } from "../../events/bus";
import { appendBall } from "../balls/repo";
import { initialState, nextBall, type Squads, type State } from "./engine";

async function loadSquads(db: Pool | PoolClient, id: string): Promise<Squads> {
  const { rows } = await db.query<Player & { home: boolean }>(
    `SELECT p.id,p.name,p.team_id=m.home_team_id AS home
 FROM matches m JOIN players p ON p.team_id IN (m.home_team_id,m.away_team_id)
 WHERE m.id=$1 ORDER BY p.id`,
    [id],
  );
  const squads: Squads = [[], []];
  for (const { id, name, home } of rows) squads[home ? 0 : 1].push({ id, name });
  if (squads.some((team) => team.length !== 11)) throw new Error("Expected two squads of eleven");
  return squads;
}

export function createRunner(
  db: Pool,
  intervalMs: number,
  bus: BallBus = localBus(),
  id = "demo",
  onError: (error: unknown) => void = console.error,
  leaderSession?: () => PoolClient,
) {
  // Reserve a little headroom for scheduling jitter and the database commit.
  const period = Math.min(intervalMs, 2900);
  let squads: Squads | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending = Promise.resolve();
  function enqueue<T>(work: () => Promise<T>) {
    const result = pending.then(work);
    pending = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
  function step() {
    return enqueue(async () => {
      const session = leaderSession?.();
      const teams = (squads ??= await loadSquads(session ?? db, id));
      const seed = Date.now() >>> 0;
      const ball = await appendBall<State>(
        db,
        id,
        ({ sim_state, cycle }) => nextBall(sim_state ?? initialState(seed, cycle), teams),
        session,
      );
      bus.publish(ball);
      return ball;
    });
  }
  function start() {
    if (timer) return;
    let due = Date.now() + period;
    function schedule() {
      const handle = setTimeout(
        async () => {
          try {
            await step();
          } catch (error) {
            onError(error);
          }
          if (timer !== handle) return;
          due += period;
          if (due < Date.now()) due = Date.now() + period;
          schedule();
        },
        Math.max(0, due - Date.now()),
      );
      timer = handle;
    }
    schedule();
  }
  function stop() {
    clearTimeout(timer);
    timer = undefined;
    return pending;
  }
  function reset() {
    return enqueue(async () => {
      const result = await (leaderSession?.() ?? db).query<{ cycle: number }>(
        "UPDATE match_state SET cycle=cycle+1,sim_state=NULL WHERE match_id=$1 RETURNING cycle",
        [id],
      );
      return result.rows[0]!.cycle;
    });
  }
  return {
    id,
    step,
    start,
    stop,
    reset,
    bus,
    get running() {
      return timer !== undefined;
    },
  };
}
export type Runner = ReturnType<typeof createRunner>;
