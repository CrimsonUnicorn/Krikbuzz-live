import { Readable } from "node:stream";
import { computeScoreboard, emptyScoreboard } from "@krikbuzz/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Pool } from "../../db/pool";
import { HttpError, parseInput } from "../../plugins/errors";
import { getLatestSeq, listSince } from "../balls/repo";

const querySchema = z.object({
  since: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().nonnegative()).default(0),
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(1000)).optional(),
});
interface Match {
  id: string;
  title: string;
  status: string;
  cycle: number;
  last_seq: number;
}
const unknownMatch = () => new HttpError(404, "NOT_FOUND", "Unknown match");

async function summaries(db: Pool, id?: string) {
  const { rows } = await db.query<Match>(
    `SELECT id,title,status,cycle,last_seq FROM matches JOIN match_state ON match_id=id
 WHERE ($1::text IS NULL OR id=$1) ORDER BY id`,
    [id],
  );
  return Promise.all(
    rows.map(async ({ id, title, status, cycle, last_seq }) => {
      const balls = await listSince(db, id, 0, undefined, cycle, last_seq);
      return {
        id,
        title,
        status,
        scoreboard: balls.length ? computeScoreboard(balls) : emptyScoreboard(cycle),
      };
    }),
  );
}

async function history(db: Pool, id: string, since: number, limit: number, through: number) {
  const balls = await listSince(db, id, since, limit, undefined, through);
  if (!balls.length) return balls;
  const { rows } = await db.query<{ seq: number; text: string; source: string }>(
    "SELECT seq,text,source FROM ball_commentary WHERE match_id=$1 AND seq>$2 AND seq<=$3",
    [id, since, balls.at(-1)!.seq],
  );
  const lines = new Map(rows.map(({ seq, ...line }) => [seq, line]));
  return balls.map((ball) => ({ ...ball, commentary: lines.get(ball.seq) }));
}

// Stream bounded batches up to a fixed high-water mark, even while the simulator advances.
async function* replay(db: Pool, id: string, since: number, through: number) {
  yield '{"balls":[';
  let separator = "";
  while (since < through) {
    const batch = await history(db, id, since, 1000, through);
    if (!batch.length) throw new Error("Missing replay deliveries");
    yield separator + batch.map((b) => JSON.stringify(b)).join(",");
    separator = ",";
    since = batch.at(-1)!.seq;
  }
  yield "]}";
}
export async function matchRoutes(app: FastifyInstance, { db }: { db: Pool }) {
  app.get("/matches", async () => ({ matches: await summaries(db) }));
  app.get<{ Params: { id: string } }>("/matches/:id", async (req) => {
    const summary = (await summaries(db, req.params.id))[0];
    if (!summary) throw unknownMatch();
    const { scoreboard, ...match } = summary;
    return { match, scoreboard };
  });
  app.get<{ Params: { id: string } }>("/matches/:id/balls", async (req, reply) => {
    const { id } = req.params;
    const { since, limit } = parseInput(querySchema, req.query);
    const through = await getLatestSeq(db, id);
    if (through === undefined) throw unknownMatch();
    if (limit) {
      const balls = await history(db, id, since, limit, through);
      const last = balls.at(-1)?.seq;
      return { balls, nextSince: last && last < through ? last : null };
    }
    return reply
      .type("application/json")
      .send(Readable.from(replay(db, id, since, through), { objectMode: false }));
  });
}
