import type { LlmClient } from "../llm/client";
import { allowed } from "../moderation/service";
import { checkLimit, type RateLimitStore } from "../ratelimit/limiter";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Pool } from "../../db/pool";
import { authenticate } from "../../plugins/auth";
import { HttpError, parseInput } from "../../plugins/errors";
import { getLatestSeq } from "../balls/repo";
import type { MatchBus } from "../../events/bus";

const body = z.strictObject({
  text: z
    .string()
    .trim()
    .min(1)
    .refine(
      (t) => !t.includes("\0") && Array.from(t).length <= 280,
      "Expected up to 280 characters",
    ),
});
const query = z.object({
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(100)).default(50),
});
type Match = { Params: { id: string } };
const path = "/matches/:id/chat";
export async function chatRoutes(
  app: FastifyInstance,
  {
    db,
    publish,
    limiter,
    llm,
  }: {
    db: Pool;
    publish: MatchBus["publish"];
    limiter: RateLimitStore;
    llm?: LlmClient;
  },
) {
  async function checkMatch(id: string) {
    if (id.includes("\0") || (await getLatestSeq(db, id)) === undefined)
      throw new HttpError(404, "NOT_FOUND", "Unknown match");
  }
  app.post<Match>(path, { onRequest: authenticate(db) }, async (req, reply) => {
    const matchId = req.params.id;
    const { id, name } = req.user;
    await checkMatch(matchId);
    await checkLimit(limiter, id + ":" + matchId);
    const { text } = parseInput(body, req.body);
    if (!(await allowed(text, llm)))
      throw new HttpError(422, "MESSAGE_BLOCKED", "Message blocked by moderation");
    const result = await db.query<{ id: string; created_at: Date }>(
      "INSERT INTO chat_messages(match_id,user_id,text) VALUES ($1,$2,$3) RETURNING id,created_at",
      [matchId, id, text],
    );
    const row = result.rows[0]!;
    const message = {
      id: row.id,
      matchId,
      user: { id, name },
      text,
      createdAt: row.created_at.toISOString(),
    };
    publish({ type: "chat", ...message });
    return reply.code(201).send({ message });
  });
  app.get<Match>(path, async (req) => {
    const { limit } = parseInput(query, req.query);
    await checkMatch(req.params.id);
    const { rows } = await db.query(
      `SELECT c.id,c.match_id AS "matchId",json_build_object('id',u.id,'name',u.name) AS "user",c.text,c.created_at AS "createdAt"
FROM chat_messages c JOIN users u ON u.id=c.user_id WHERE match_id=$1
ORDER BY c.created_at DESC,c.id DESC LIMIT $2`,
      [req.params.id, limit],
    );
    return { messages: rows.reverse() };
  });
}
