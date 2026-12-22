import { loadConfig } from "../../src/config";

export function testConfig(env: Record<string, string> = {}) {
  return loadConfig({
    NODE_ENV: "test",
    DATABASE_URL: "postgres://unused",
    JWT_SECRET: "test-secret-that-is-at-least-32-characters",
    ...env,
  });
}
