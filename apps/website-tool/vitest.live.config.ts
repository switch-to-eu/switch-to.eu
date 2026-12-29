import path from "node:path";

import { defineTestConfig } from "@switch-to-eu/test-kit/config";

// These tests call real DNS, WHOIS and HTTP servers. No gate runs them.
export default defineTestConfig(
  {
    test: { globals: true },
    resolve: {
      alias: {
        "@/lib": path.resolve(import.meta.dirname, "./lib"),
        "@/server": path.resolve(import.meta.dirname, "./server"),
        "@/components": path.resolve(import.meta.dirname, "./components"),
        "@/hooks": path.resolve(import.meta.dirname, "./hooks"),
        "@i18n": path.resolve(import.meta.dirname, "./i18n"),
      },
    },
  },
  { kinds: ["live"], isolation: "provider-only" },
);
