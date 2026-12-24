import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Pool } from "../../db/pool";
import { authenticate } from "../../plugins/auth";
import { HttpError, parseInput } from "../../plugins/errors";
import { getLatestSeq } from "../balls/repo";
import { LlmError, type LlmClient } from "../llm/client";
import { checkLimit, type RateLimitStore } from "../ratelimit/limiter";
import { compose } from "./compose";
import { classify } from "./router";
import { stats } from "./stats";

const body = z.strictObject({ question: z.string().trim().min(1).max(500) });
interface Dependencies {
  db: Pool;
  llm?: LlmClient;
  limiter: RateLimitStore;
}
export async function askRoutes(app: FastifyInstance, { db, llm, limiter }: Dependencies) {
  app.post<{ Params: { id: string } }>(
    "/matches/:id/ask",
    { onRequest: authenticate(db) },
    async (req) => {
      const { question } = parseInput(body, req.body);
      const { id } = req.params;
      await checkLimit(limiter, req.user.id);
      if (id.includes("\0") || (await getLatestSeq(db, id)) === undefined)
        throw new HttpError(404, "NOT_FOUND", "Unknown match");
      try {
        const query = await classify(question, llm);
        return { answer: compose(query ? await stats(db, id, query) : null) };
      } catch (error) {
        if (error instanceof LlmError && error.code === "BUSY")
          throw new HttpError(429, "RATE_LIMITED", "AI service busy", { "Retry-After": "1" });
        throw error;
      }
    },
  );
}
