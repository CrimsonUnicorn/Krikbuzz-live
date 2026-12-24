import type { Delivery } from "@krikbuzz/shared";
import type { FastifyInstance } from "fastify";
import type { Pool } from "../../src/db/pool";
import { createUser } from "../../src/modules/users/repo";
export const delivery: Delivery = {
  cycle: 1,
  innings: 1,
  over: 1,
  deliveryInOver: 1,
  legalBallsInOver: 1,
  isLegal: true,
  batter: { id: 1, name: "Ari Das" },
  bowler: { id: 12, name: "Ravi Lal" },
  runsBat: 1,
  extrasType: null,
  extrasRuns: 0,
  totalRuns: 1,
  wicket: null,
};
export async function fan(app: FastifyInstance, db: Pool, name: string) {
  const user = await createUser(db, { name, email: name + "@example.org", passwordHash: "unused" });
  const id = user!.id;
  return { id, headers: { authorization: "Bearer " + app.jwt.sign({ sub: id, role: "fan" }) } };
}
