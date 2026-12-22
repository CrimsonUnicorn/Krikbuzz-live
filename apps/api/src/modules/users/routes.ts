import type { FastifyInstance } from "fastify";
import type { Pool } from "../../db/pool";
import { authenticate } from "../../plugins/auth";

export async function userRoutes(app: FastifyInstance, { db }: { db: Pool }): Promise<void> {
  app.get("/me", { onRequest: authenticate(db) }, async (request) => ({ user: request.user }));
}
