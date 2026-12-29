import { z } from "zod";

/** The Redis database of a tool. */
export const redisEnv = { REDIS_URL: z.url() };

/** The GitHub App that makes an issue from the feedback form. The form needs all five keys. */
export const githubEnv = {
  GITHUB_APP_ID: z.string().optional(),
  GITHUB_APP_PRIVATE_KEY: z.string().optional(),
  GITHUB_APP_INSTALLATION_ID: z.string().optional(),
  GITHUB_REPO_OWNER: z.string().optional(),
  GITHUB_REPO_NAME: z.string().optional(),
};
