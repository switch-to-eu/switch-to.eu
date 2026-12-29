import path from "node:path";

import { defineTestConfig } from "@switch-to-eu/test-kit/config";

// These tests start a Redis container, so they need Docker.
export default defineTestConfig(
  {
    test: { name: "privnote", globals: true, globalSetup: ["@switch-to-eu/db/test-redis-setup"] },
    resolve: {
      alias: {
        "@/lib": path.resolve(import.meta.dirname, "./lib"),
        "@/server": path.resolve(import.meta.dirname, "./server"),
        "@components": path.resolve(import.meta.dirname, "./components"),
        "@hooks": path.resolve(import.meta.dirname, "./hooks"),
        "@i18n": path.resolve(import.meta.dirname, "./i18n"),
      },
    },
  },
  { kinds: ["db"] },
);
