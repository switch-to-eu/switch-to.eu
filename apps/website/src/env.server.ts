import "server-only";

import { githubEnv } from "@switch-to-eu/db/env";
import { defineEnv } from "@switch-to-eu/env";
import { z } from "zod";

/** The server keys. The build fails when a required key is missing. */
export const env = defineEnv({
  server: {
    ...githubEnv,
    // The website keeps a copy of the feedback in Redis. It also works without.
    REDIS_URL: z.url().optional(),
    MAIL_COACH_API_KEY: z.string().optional(),
    MAIL_COACH_DOMAIN: z.string().optional(),
    MAIL_COACH_LIST_ID: z.string().optional(),
    INDEXNOW_KEY: z.string().optional(),
    INDEXNOW_SUBMIT_SECRET: z.string().optional(),
    // "1" shows the drafts in a production build.
    SHOW_DRAFTS: z.string().optional(),
  },
  runtimeEnv: process.env,
});
