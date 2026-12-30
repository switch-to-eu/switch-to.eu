import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./test",
  testMatch: "**/*.e2e.test.ts",
  testIgnore: ["**/load-players*"],
  timeout: 30_000,
  retries: 1,
  use: {
    baseURL: "http://localhost:5018",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium" },
    },
  ],
  webServer: {
    command:
      "export REDIS_URL=${REDIS_URL:-redis://localhost:6379}; pnpm build && pnpm start -p 5018",
    url: "http://localhost:5018",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
