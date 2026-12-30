const reason =
  "A person starts this load test by hand and gives the join URL in the shell. No gate runs it.";

/** Exact files that may read the environment, with a reason for each rule. */
export const envExceptions = [
  {
    file: "packages/blocks/src/data/tools.ts",
    rules: {
      "@switch-to-eu/env-schema/no-process-env": {
        reason:
          "Browser code reads this file. The bundler replaces only the full name process.env.NODE_ENV.",
      },
    },
  },
  {
    file: "apps/quiz/test/load-players.e2e.test.ts",
    rules: {
      "@switch-to-eu/env/no-process-env-in-tests": { reason },
      "turbo/no-undeclared-env-vars": { vars: ["JOIN_URL", "PLAYERS"], reason },
    },
  },
];
