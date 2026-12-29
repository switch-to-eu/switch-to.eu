import "server-only";

import { githubEnv, redisEnv } from "@switch-to-eu/db/env";
import { defineEnv } from "@switch-to-eu/env";

import { networkEnv } from "./env-network";

/** The server keys. The build fails when a required key is missing. */
export const env = defineEnv({
  server: {
    ...githubEnv,
    ...redisEnv,
    ...networkEnv,
  },
  runtimeEnv: process.env,
});
