import type { Bucket } from "@krikbuzz/shared";
import type { Pool } from "../../db/pool";
import { HttpError } from "../../plugins/errors";

interface PredictionInput {
  innings: number;
  over: number;
  bucket: Bucket;
}
export const fields =
  'id,cycle,innings,"over",bucket,points,scored_at AS "scoredAt",voided_at AS "voidedAt"';
export async function predict(
  db: Pool,
  id: string,
  user: string,
  { innings, over, bucket }: PredictionInput,
) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    // Read the ball in a separate statement so we see any append that held the lock.
    const state = (
      await client.query<{
        cycle: number;
        last_seq: number;
        sim_state: { cycle: number; innings: number } | null;
      }>("SELECT cycle,last_seq,sim_state FROM match_state WHERE match_id=$1 FOR SHARE", [id])
    ).rows[0];
    if (!state) throw new HttpError(404, "NOT_FOUND", "Unknown match");
    const current = (
      await client.query<{ innings: number; over: number }>(
        'SELECT innings,"over" FROM balls WHERE match_id=$1 AND seq=$2 AND cycle=$3',
        [id, state.last_seq, state.cycle],
      )
    ).rows[0];
    const invalid = new HttpError(
      422,
      "INELIGIBLE",
      "Predict only the next over of the current innings",
    );
    if (over < 2 || over > 20 || innings < 1 || innings > 2 || !current) throw invalid;
    if (innings < current.innings || (innings === current.innings && over <= current.over))
      throw new HttpError(409, "LOCKED", "Over already started");
    const next = state.sim_state;
    if (
      innings !== current.innings ||
      over !== current.over + 1 ||
      (next && (next.cycle !== state.cycle || next.innings !== innings))
    )
      throw invalid;
    const result = await client.query(
      `INSERT INTO predictions(user_id,match_id,cycle,innings,"over",bucket)
VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT(user_id,match_id,cycle,innings,"over") DO NOTHING RETURNING ${fields}`,
      [user, id, state.cycle, innings, over, bucket],
    );
    if (!result.rowCount) throw new HttpError(409, "DUPLICATE", "Already predicted");
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
