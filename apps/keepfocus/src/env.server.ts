import "server-only";

import { githubEnv } from "@switch-to-eu/db/env";
import { defineEnv } from "@switch-to-eu/env";

/** The server keys. The build fails when a required key is missing. */
export const env = defineEnv({
  server: {
    ...githubEnv,
  },
  runtimeEnv: process.env,
});
