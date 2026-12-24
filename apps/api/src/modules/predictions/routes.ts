import { getLatestSeq } from "../balls/repo";
import { leaderboard } from "./leaderboard";
import { buckets } from "@krikbuzz/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Pool } from "../../db/pool";
import { authenticate, requireRole } from "../../plugins/auth";
import { HttpError, parseInput } from "../../plugins/errors";
import { fields, predict } from "./service";

const body = z.strictObject({ innings: z.int(), over: z.int(), bucket: z.enum(buckets) });
type Match = { Params: { id: string } };
export async function predictionRoutes(app: FastifyInstance, { db }: { db: Pool }) {
  const onRequest = [authenticate(db), requireRole("fan")];
  app.post<Match>("/matches/:id/predictions", { onRequest }, async (req, reply) => {
    const prediction = await predict(db, req.params.id, req.user.id, parseInput(body, req.body));
    return reply.code(201).send({ prediction });
  });
  async function checkMatch(id: string) {
    if ((await getLatestSeq(db, id)) === undefined)
      throw new HttpError(404, "NOT_FOUND", "Unknown match");
  }
  app.get<Match>("/matches/:id/leaderboard", async (req) => {
    await checkMatch(req.params.id);
    return { leaderboard: await leaderboard(db, req.params.id) };
  });
  app.get<Match>("/matches/:id/predictions/me", { onRequest }, async (req) => {
    await checkMatch(req.params.id);
    const { rows } = await db.query(
      `SELECT ${fields} FROM predictions WHERE user_id=$1 AND match_id=$2
AND cycle=(SELECT cycle FROM match_state WHERE match_id=$2) ORDER BY innings,"over"`,
      [req.user.id, req.params.id],
    );
    return { predictions: rows };
  });
}
