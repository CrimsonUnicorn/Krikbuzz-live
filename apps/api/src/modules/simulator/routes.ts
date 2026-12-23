import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Pool } from "../../db/pool";
import { authenticate, requireRole } from "../../plugins/auth";
import { HttpError, parseInput } from "../../plugins/errors";
import type { Runner } from "./runner";

const command = z.strictObject({
  action: z.enum(["step", "start", "stop", "reset"]).default("step"),
});
export async function simulateRoutes(
  app: FastifyInstance,
  { db, runner }: { db: Pool; runner: Runner },
) {
  app.post<{ Params: { id: string } }>(
    "/matches/:id/simulate",
    { onRequest: [authenticate(db), requireRole("admin")] },
    async (req) => {
      if (req.params.id !== runner.id) throw new HttpError(404, "NOT_FOUND", "Unknown simulator");
      const { action } = parseInput(command, req.body === undefined ? {} : req.body);
      const ball = action === "step" ? await runner.step() : undefined;
      const cycle = action === "reset" ? await runner.reset() : undefined;
      if (action === "start") runner.start();
      if (action === "stop") await runner.stop();
      return { ok: true, action, running: runner.running, ball, cycle };
    },
  );
}
