import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { findUserByEmail } from "../src/modules/users/repo";
import { testConfig } from "./helpers/app";
import { createTestDatabase, type TestDatabase } from "./helpers/db";

describe("signup and login", () => {
  let db: TestDatabase;
  let app: FastifyInstance;

  beforeAll(async () => {
    db = await createTestDatabase();
    app = buildApp({ config: testConfig(), db: db.pool });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await db.close();
  });

  const post = (url: string, payload: object) => app.inject({ method: "POST", url, payload });
  const account = { email: "fan@example.com", password: "password123", name: "Fan" };

  it("signs up a fan and returns {token,user} without the password hash", async () => {
    const res = await post("/api/auth/signup", account);
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body).toEqual({
      token: expect.any(String),
      user: { id: expect.any(String), email: account.email, name: "Fan", role: "fan" },
    });
    expect(app.jwt.verify(body.token)).toMatchObject({
      sub: body.user.id,
      role: "fan",
      exp: expect.any(Number),
    });
    const stored = await findUserByEmail(db.pool, account.email);
    expect(stored!.passwordHash).toMatch(/^\$2[aby]\$10\$/);
  });

  it("rejects a duplicate email with 409", async () => {
    const res = await post("/api/auth/signup", { ...account, email: "FAN@example.com" });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("EMAIL_TAKEN");
  });

  it("ignores a role in the signup body", async () => {
    const res = await post("/api/auth/signup", {
      ...account,
      email: "sneaky@example.com",
      role: "admin",
    });
    expect(res.json().user.role).toBe("fan");
    expect((await findUserByEmail(db.pool, "sneaky@example.com"))!.role).toBe("fan");
  });

  it.each([
    ["missing fields", {}],
    ["a bad email", { ...account, email: "not-an-email" }],
    ["a short password", { ...account, email: "a@example.com", password: "short" }],
    ["an over-long password", { ...account, email: "a@example.com", password: "é".repeat(37) }],
    ["a blank name", { ...account, email: "a@example.com", name: "   " }],
  ])("rejects signup with %s", async (_label, payload) => {
    const res = await post("/api/auth/signup", payload);
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("VALIDATION_ERROR");
  });

  it("logs in with the right password, ignoring email case", async () => {
    const res = await post("/api/auth/login", {
      email: "Fan@Example.com",
      password: account.password,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      token: expect.any(String),
      user: { email: account.email, role: "fan" },
    });
  });

  it("gives the same 401 for a wrong password and an unknown email", async () => {
    const wrong = await post("/api/auth/login", { email: account.email, password: "wrong-pass" });
    const unknown = await post("/api/auth/login", {
      email: "ghost@example.com",
      password: "wrong-pass",
    });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json()).toEqual(unknown.json());
  });

  it("returns the standard error shape for malformed JSON", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      headers: { "content-type": "application/json" },
      payload: "{oops",
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("BAD_REQUEST");
  });
});
