import { defineConfig } from "vitest/config";

/**
 * Unit tests live next to the pure modules in `src/lib`. Playwright specs
 * (`tests/`) and the node-test import suite (`server/`) are run by their own
 * commands, so they must not be collected here.
 */
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
