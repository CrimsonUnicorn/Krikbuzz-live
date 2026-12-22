import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { seedAdmin } from "../src/modules/auth/seed";
import { createUser, findUserByEmail } from "../src/modules/users/repo";
import { authenticate, requireRole } from "../src/plugins/auth";
import { testConfig } from "./helpers/app";
import { createTestDatabase, type TestDatabase } from "./helpers/db";

describe("auth and role guards", () => {
  let db: TestDatabase;
  let app: FastifyInstance;
  let fan: { token: string; id: string };
  let admin: { token: string; id: string };

  const login = async (email: string, password: string) => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email, password },
    });
    const body = res.json();
    return { token: body.token as string, id: body.user.id as string };
  };

  const get = (url: string, authorization?: string) =>
    app.inject({ method: "GET", url, headers: authorization ? { authorization } : {} });

  beforeAll(async () => {
    db = await createTestDatabase();
    app = buildApp({ config: testConfig(), db: db.pool });
    app.get(
      "/api/test/admin",
      { onRequest: [authenticate(db.pool), requireRole("admin")] },
      async () => ({ ok: true }),
    );
    await app.ready();
    await app.inject({
      method: "POST",
      url: "/api/auth/signup",
      payload: { email: "fan@example.com", password: "password123", name: "Fan" },
    });
    await seedAdmin(db.pool, "admin@example.com", "admin-password");
    fan = await login("fan@example.com", "password123");
    admin = await login("admin@example.com", "admin-password");
  });

  afterAll(async () => {
    await app.close();
    await db.close();
  });

  it("returns the current user from /api/me", async () => {
    const res = await get("/api/me", `Bearer ${fan.token}`);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      user: { id: fan.id, email: "fan@example.com", name: "Fan", role: "fan" },
    });
  });

  it("returns 401 for missing, malformed, tampered, expired or wrongly signed tokens", async () => {
    const now = Math.floor(Date.now() / 1000);
    const expired = app.jwt.sign({ sub: fan.id, role: "fan", iat: now - 120 } as never, {
      expiresIn: 60,
    });
    const otherApp = buildApp({
      config: testConfig({ JWT_SECRET: "another-secret-that-is-at-least-32-chars" }),
      db: db.pool,
    });
    await otherApp.ready();
    const forged = otherApp.jwt.sign({ sub: fan.id, role: "admin" });
    await otherApp.close();
    const [header, , signature] = fan.token.split(".");
    const payload = Buffer.from(JSON.stringify({ sub: admin.id, role: "admin" })).toString(
      "base64url",
    );

    for (const authorization of [
      undefined,
      "Bearer",
      "Bearer not-a-token",
      `Basic ${fan.token}`,
      `Bearer ${header}.${payload}.${signature}`,
      `Bearer ${expired}`,
      `Bearer ${forged}`,
    ]) {
      for (const url of ["/api/me", "/api/test/admin"]) {
        const res = await get(url, authorization);
        expect(res.statusCode, `${url} ${authorization}`).toBe(401);
        expect(res.json().error.code).toBe("UNAUTHORIZED");
      }
    }
  });

  it("gives a fan 403 and an admin 200 on an admin route", async () => {
    const denied = await get("/api/test/admin", `Bearer ${fan.token}`);
    expect(denied.statusCode).toBe(403);
    expect(denied.json().error.code).toBe("FORBIDDEN");
    expect((await get("/api/test/admin", `Bearer ${admin.token}`)).statusCode).toBe(200);
  });

  it("takes the role from the database, not the token", async () => {
    const user = await createUser(db.pool, {
      email: "demoted@example.com",
      name: "D",
      passwordHash: "h",
    });
    const staleToken = app.jwt.sign({ sub: user!.id, role: "admin" });
    expect((await get("/api/test/admin", `Bearer ${staleToken}`)).statusCode).toBe(403);

    await db.pool.query("DELETE FROM users WHERE id = $1", [user!.id]);
    expect((await get("/api/me", `Bearer ${staleToken}`)).statusCode).toBe(401);
  });

  it("seeds the admin idempotently without changing the password", async () => {
    const before = await findUserByEmail(db.pool, "admin@example.com");
    expect(await seedAdmin(db.pool, "Admin@example.com", "different-password")).toBe("exists");
    expect(await findUserByEmail(db.pool, "admin@example.com")).toEqual(before);
  });

  it("does not promote an existing fan account", async () => {
    expect(await seedAdmin(db.pool, "fan@example.com", "admin-password")).toBe("email-taken");
    expect((await findUserByEmail(db.pool, "fan@example.com"))!.role).toBe("fan");
  });
});
