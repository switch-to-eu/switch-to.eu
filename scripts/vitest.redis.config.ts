import { defineConfig } from "vitest/config";

/** The wave runs the Redis container tests of all apps as one suite. */
export default defineConfig({
  test: {
    projects: [
      "apps/listy/vitest.redis.config.ts",
      "apps/privnote/vitest.redis.config.ts",
    ],
  },
});
