import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config";

const valid = {
  DATABASE_URL: "postgres://u:p@localhost:5432/db",
  JWT_SECRET: "x".repeat(32),
};

describe("loadConfig", () => {
  it("applies defaults for a minimal valid environment", () => {
    const config = loadConfig(valid);
    expect(config.port).toBe(4000);
    expect(config.simBallIntervalMs).toBe(3000);
    expect(config.chatRateLimit).toEqual({ max: 5, windowMs: 10_000 });
    expect(config.askRateLimit).toEqual({ max: 10, windowMs: 60_000 });
    expect(config.redisUrl).toBeUndefined();
    expect(config.corsOrigins).toEqual(["http://localhost:3000"]);
    expect(config.trustProxy).toBeUndefined();
  });

  it("reads a trusted proxy allow-list", () => {
    expect(loadConfig({ ...valid, TRUST_PROXY: " 10.0.0.10,10.0.1.0/24 " }).trustProxy).toBe(
      "10.0.0.10,10.0.1.0/24",
    );
  });

  it("rejects a missing DATABASE_URL", () => {
    expect(() => loadConfig({ JWT_SECRET: valid.JWT_SECRET })).toThrow(/DATABASE_URL/);
  });

  it("rejects a missing or short JWT_SECRET", () => {
    expect(() => loadConfig({ DATABASE_URL: valid.DATABASE_URL })).toThrow(/JWT_SECRET/);
    expect(() => loadConfig({ ...valid, JWT_SECRET: "short" })).toThrow(/JWT_SECRET/);
  });

  it("rejects the example JWT_SECRET in production", () => {
    const placeholder = "change-me-to-a-long-random-string-at-least-32-chars";
    expect(() => loadConfig({ ...valid, NODE_ENV: "production", JWT_SECRET: placeholder })).toThrow(
      /Replace the example JWT_SECRET/,
    );
    expect(loadConfig({ ...valid, NODE_ENV: "production" }).nodeEnv).toBe("production");
    expect(loadConfig({ ...valid, JWT_SECRET: placeholder }).nodeEnv).toBe("development");
  });

  it("rejects a simulator interval above 3000 ms", () => {
    expect(() => loadConfig({ ...valid, SIM_BALL_INTERVAL_MS: "5000" })).toThrow(
      /SIM_BALL_INTERVAL_MS/,
    );
  });

  it("treats blank optional values as unset and parses CORS origins", () => {
    const config = loadConfig({
      ...valid,
      REDIS_URL: "",
      CORS_ORIGINS: "https://a.example, https://b.example",
    });
    expect(config.redisUrl).toBeUndefined();
    expect(config.corsOrigins).toEqual(["https://a.example", "https://b.example"]);
  });

  it("requires GROQ_MODEL when GROQ_API_KEY is set", () => {
    expect(() => loadConfig({ ...valid, GROQ_API_KEY: "key" })).toThrow(/GROQ_MODEL/);
  });

  it("requires admin email and password together", () => {
    expect(() => loadConfig({ ...valid, ADMIN_EMAIL: "a@b.co" })).toThrow(/ADMIN_/);
  });

  it("rejects admin credentials that could not be used to log in", () => {
    const admin = { ...valid, ADMIN_EMAIL: "a@b.co", ADMIN_PASSWORD: "long-enough" };
    expect(loadConfig(admin).adminEmail).toBe("a@b.co");
    expect(() => loadConfig({ ...admin, ADMIN_EMAIL: "admin" })).toThrow(/ADMIN_EMAIL/);
    expect(() => loadConfig({ ...admin, ADMIN_PASSWORD: "short" })).toThrow(/ADMIN_PASSWORD/);
  });
});
