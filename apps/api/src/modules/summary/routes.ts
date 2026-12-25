import type { FastifyInstance } from "fastify";
import type { Pool } from "../../db/pool";
import { HttpError } from "../../plugins/errors";
import { getLatestSeq } from "../balls/repo";
import { readSummaries } from "./repo";

export async function summaryRoutes(app: FastifyInstance, { db }: { db: Pool }) {
  app.get<{ Params: { id: string } }>("/matches/:id/summaries", async (request) => {
    const { id } = request.params;
    if (id.includes("\0") || (await getLatestSeq(db, id)) === undefined)
      throw new HttpError(404, "NOT_FOUND", "Unknown match");
    return { summaries: await readSummaries(db, id) };
  });
}
