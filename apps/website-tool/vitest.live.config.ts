import path from "node:path";

import { defineConfig } from "vitest/config";

// These tests call real DNS, WHOIS and HTTP servers. No gate runs them.
// They do not use defineTestConfig, because its isolation blocks each fetch to
// a real host. The detectors catch that error, so a test could pass without
// contact with a server.
export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["test/**/*.live.test.ts"],
  },
  resolve: {
    alias: {
      "@/lib": path.resolve(import.meta.dirname, "./lib"),
      "@/server": path.resolve(import.meta.dirname, "./server"),
      "@/components": path.resolve(import.meta.dirname, "./components"),
      "@/hooks": path.resolve(import.meta.dirname, "./hooks"),
      "@i18n": path.resolve(import.meta.dirname, "./i18n"),
    },
  },
});
