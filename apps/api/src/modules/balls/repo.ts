import type { Ball, Delivery } from "@krikbuzz/shared";
import type { PoolClient } from "pg";
import type { Pool } from "../../db/pool";
import { HttpError } from "../../plugins/errors";

interface Cursor<T> {
  cycle: number;
  last_seq: number;
  sim_state: T | null;
}
type Generate<T> = (cursor: Cursor<T>) => { ball: Delivery; state: T };

// Generate under the same lock as sequence allocation so a second writer sees the new cursor.
export async function appendBall<T>(
  db: Pool,
  id: string,
  input: Delivery | Generate<T>,
  session?: PoolClient,
): Promise<Ball> {
  const client = session ?? (await db.connect());
  try {
    await client.query("BEGIN");
    const cursor = (
      await client.query<Cursor<T>>("SELECT * FROM match_state WHERE match_id=$1 FOR UPDATE", [id])
    ).rows[0];
    if (!cursor) throw new HttpError(404, "NOT_FOUND", "Unknown match");
    const { ball: b, state } =
      typeof input === "function" ? input(cursor) : { ball: input, state: cursor.sim_state };
    const seq = cursor.last_seq + 1;
    const inserted = await client.query<{ created_at: Date }>(
      `INSERT INTO balls
 (match_id,seq,cycle,innings,"over",delivery_in_over,legal_balls_in_over,is_legal,batter_id,bowler_id,runs_bat,extras_type,extras_runs,wicket_kind,player_out_id)
 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING created_at`,
      [
        id,
        seq,
        b.cycle,
        b.innings,
        b.over,
        b.deliveryInOver,
        b.legalBallsInOver,
        b.isLegal,
        b.batter.id,
        b.bowler.id,
        b.runsBat,
        b.extrasType,
        b.extrasRuns,
        b.wicket?.kind,
        b.wicket?.playerOutId,
      ],
    );
    await client.query(
      "UPDATE match_state SET last_seq=$2,cycle=$3,sim_state=$4 WHERE match_id=$1",
      [id, seq, b.cycle, state],
    );
    await client.query("COMMIT");
    return {
      ...b,
      type: "ball",
      matchId: id,
      seq,
      createdAt: inserted.rows[0]!.created_at.toISOString(),
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    if (!session) client.release();
  }
}

export async function getLatestSeq(db: Pool, id: string) {
  return (
    await db.query<{ last_seq: number }>("SELECT last_seq FROM match_state WHERE match_id=$1", [id])
  ).rows[0]?.last_seq;
}

export async function listSince(
  db: Pool,
  id: string,
  since: number,
  limit?: number,
  cycle?: number,
  through?: number,
): Promise<Ball[]> {
  const result = await db.query<Omit<Ball, "createdAt"> & { createdAt: Date }>(
    `
 SELECT 'ball' AS type, b.match_id AS "matchId",seq,cycle,innings,"over",
 delivery_in_over AS "deliveryInOver",legal_balls_in_over AS "legalBallsInOver",is_legal AS "isLegal",
 json_build_object('id',p.id,'name',p.name) AS batter,json_build_object('id',q.id,'name',q.name) AS bowler,
 runs_bat AS "runsBat",extras_type AS "extrasType",extras_runs AS "extrasRuns",runs_bat+extras_runs AS "totalRuns",
 CASE WHEN wicket_kind IS NOT NULL THEN json_build_object('kind',wicket_kind,'playerOutId',player_out_id) END AS wicket,
 created_at AS "createdAt"
 FROM balls b JOIN players p ON p.id=b.batter_id JOIN players q ON q.id=b.bowler_id
 WHERE match_id=$1 AND seq>$2::bigint AND ($4::int IS NULL OR cycle=$4) AND ($5::int IS NULL OR seq<=$5)
 ORDER BY seq LIMIT $3`,
    [id, since, limit, cycle, through],
  );
  return result.rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}
