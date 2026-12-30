import { z } from "zod";

/** The environment that the metadata helpers read. Vercel sets VERCEL_ENV. */
export const i18nEnv = {
  NEXT_PUBLIC_URL: z.url().optional(),
  VERCEL_ENV: z.enum(["production", "preview", "development"]).optional(),
};
