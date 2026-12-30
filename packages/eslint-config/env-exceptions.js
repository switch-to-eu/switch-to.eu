const reason =
  "A person starts this load test by hand and gives the join URL in the shell. No gate runs it.";

/** Exact test files that may read the environment, with a reason for each rule. */
export const envExceptions = [
  {
    file: "apps/quiz/test/load-players.e2e.test.ts",
    rules: {
      "@switch-to-eu/env/no-process-env-in-tests": { reason },
      "turbo/no-undeclared-env-vars": { vars: ["JOIN_URL", "PLAYERS"], reason },
    },
  },
];
