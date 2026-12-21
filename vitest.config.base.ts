import { defineConfig } from "vitest/config";

export const baseConfig = defineConfig({
  test: {
    include: ["test/**/*.test.ts", "src/**/*.test.{ts,tsx}"],
    passWithNoTests: true,
  },
});
