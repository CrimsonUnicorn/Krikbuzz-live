import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/contract/**/*.test.ts"],
    testTimeout: 60_000,
    // Vite sets BASE_URL in the test worker. Capture the API target before that happens.
    env: { CONTRACT_API_URL: process.env.BASE_URL?.trim() || "http://localhost:4000" },
  },
});
