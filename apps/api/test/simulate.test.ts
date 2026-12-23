import { expect, it } from "vitest";
import { buildApp } from "../src/app";
import { createUser, type Role } from "../src/modules/users/repo";
import { createTestDatabase } from "./helpers/db";
import { testConfig } from "./helpers/app";

it("enforces roles and preserves history through admin controls", async () => {
  const db = await createTestDatabase();
  const app = buildApp({ config: testConfig(), db: db.pool });
  try {
    await app.ready();
    async function token(role: Role) {
      const user = await createUser(db.pool, {
        name: role,
        email: role + "@example.com",
        passwordHash: "unused",
        role,
      });
      return "Bearer " + app.jwt.sign({ sub: user!.id, role });
    }
    const post = (authorization?: string, action?: string, id = "demo") =>
      app.inject({
        method: "POST",
        url: "/api/matches/" + id + "/simulate",
        headers: authorization ? { authorization } : {},
        payload: action ? { action } : undefined,
      });
    expect((await post()).statusCode).toBe(401);
    expect((await post(await token("fan"))).statusCode).toBe(403);
    const admin = await token("admin");
    expect((await post(admin, "wrong")).statusCode).toBe(400);
    expect((await post(admin, "step", "unknown")).statusCode).toBe(404);
    const first = await post(admin);
    expect(first.statusCode).toBe(200);
    expect(first.json()).toMatchObject({ ok: true, action: "step", ball: { seq: 1, cycle: 1 } });
    expect((await post(admin, "start")).json().running).toBe(true);
    expect((await post(admin, "stop")).json().running).toBe(false);
    expect((await post(admin, "reset")).json().cycle).toBe(2);
    expect((await app.inject({ url: "/api/matches/demo" })).json().scoreboard).toMatchObject({
      cycle: 2,
      deliveries: 0,
    });
    expect((await post(admin, "step")).json().ball).toMatchObject({
      seq: 2,
      cycle: 2,
      deliveryInOver: 1,
    });
    expect((await app.inject({ url: "/api/matches/demo/balls" })).json().balls).toHaveLength(2);
  } finally {
    await app.close();
    await db.close();
  }
});
