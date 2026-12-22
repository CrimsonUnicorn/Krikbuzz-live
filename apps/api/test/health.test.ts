import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { createPool } from "../src/db/pool";
import { testConfig } from "./helpers/app";

describe("GET /api/health", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    // The pool connects lazily, so health needs no database.
    app = buildApp({ config: testConfig(), db: createPool("postgres://unused") });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("returns exactly {status:'ok'} with 200", async () => {
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok" });
  });

  it("returns the JSON error shape for unknown routes", async () => {
    const res = await app.inject({ method: "GET", url: "/api/nope" });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "NOT_FOUND", message: "Route not found" } });
  });
});
