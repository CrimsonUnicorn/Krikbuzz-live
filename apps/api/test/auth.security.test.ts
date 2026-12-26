import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { testConfig } from "./helpers/app";
import { createTestDatabase, type TestDatabase } from "./helpers/db";

const WINDOW_MS = 15 * 60_000;

describe("auth hardening", () => {
  let db: TestDatabase;
  let app: FastifyInstance;
  let clock = 1_000_000;

  beforeAll(async () => {
    db = await createTestDatabase();
    app = buildApp({
      config: testConfig({ CORS_ORIGINS: "https://web.example", TRUST_PROXY: "10.0.0.10" }),
      db: db.pool,
      now: () => clock,
    });
    await app.ready();
    for (const email of ["a@example.com", "b@example.com"]) {
      await app.inject({
        method: "POST",
        url: "/api/auth/signup",
        payload: { email, password: "password123", name: "Fan" },
      });
    }
  });

  afterAll(async () => {
    await app.close();
    await db.close();
  });

  const login = (email: string, password: string, remoteAddress = "10.0.0.1") =>
    app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email, password },
      remoteAddress,
    });

  it("does not count successful logins", async () => {
    for (let i = 0; i < 12; i++) {
      expect((await login("b@example.com", "password123")).statusCode).toBe(200);
    }
  });

  it("blocks after 10 failures per IP and email, then recovers after the window", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await login("a@example.com", "wrong-password")).statusCode).toBe(401);
    }
    const blocked = await login("A@example.com", "password123");
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe("RATE_LIMITED");
    expect(blocked.headers["retry-after"]).toBe(String(WINDOW_MS / 1000));

    expect((await login("a@example.com", "password123", "10.0.0.2")).statusCode).toBe(200);
    expect((await login("b@example.com", "password123")).statusCode).toBe(200);

    clock += WINDOW_MS;
    expect((await login("a@example.com", "password123")).statusCode).toBe(200);
  });

  it("limits parallel guesses, for unknown emails too", async () => {
    const results = await Promise.all(
      Array.from({ length: 15 }, () => login("ghost@example.com", "wrong-password")),
    );
    const statuses = results.map((res) => res.statusCode);
    expect(statuses.filter((status) => status === 401)).toHaveLength(10);
    expect(statuses.filter((status) => status === 429)).toHaveLength(5);
  });

  it("keeps login quotas separate for clients behind the configured proxy", async () => {
    const forwardedLogin = (ip: string, password: string) =>
      app.inject({
        method: "POST",
        url: "/api/auth/login",
        remoteAddress: "10.0.0.10",
        headers: { "x-forwarded-for": ip },
        payload: { email: "b@example.com", password },
      });

    for (let i = 0; i < 10; i++) {
      expect((await forwardedLogin("192.0.2.11", "wrong-password")).statusCode).toBe(401);
    }
    expect((await forwardedLogin("192.0.2.11", "password123")).statusCode).toBe(429);
    expect((await forwardedLogin("192.0.2.12", "password123")).statusCode).toBe(200);
  });

  it("allows only configured CORS origins", async () => {
    const preflight = (origin: string) =>
      app.inject({
        method: "OPTIONS",
        url: "/api/auth/login",
        headers: { origin, "access-control-request-method": "POST" },
      });
    const allowed = await preflight("https://web.example");
    expect(allowed.statusCode).toBe(204);
    expect(allowed.headers["access-control-allow-origin"]).toBe("https://web.example");
    expect(
      (await preflight("https://evil.example")).headers["access-control-allow-origin"],
    ).toBeUndefined();
  });

  it("sets security headers, including on errors, and never caches tokens", async () => {
    const res = await app.inject({ method: "GET", url: "/api/nope" });
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["content-security-policy"]).toContain("default-src 'none'");
    expect((await login("b@example.com", "password123")).headers["cache-control"]).toBe("no-store");
  });
});
