import { defineEnv } from "@switch-to-eu/env";
import { z } from "zod";

/** The keys that the browser code can read. Vercel sets VERCEL and VERCEL_ENV. */
export const env = defineEnv({
  clientPrefix: "NEXT_PUBLIC_",
  client: { NEXT_PUBLIC_URL: z.url().default("https://privnote.switch-to.eu") },
  shared: {
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("production"),
    VERCEL: z.string().optional(),
    VERCEL_ENV: z.enum(["production", "preview", "development"]).optional(),
  },
  // Next replaces each full name at build time, so list each key.
  runtimeEnv: {
    NEXT_PUBLIC_URL: process.env.NEXT_PUBLIC_URL,
    NODE_ENV: process.env.NODE_ENV,
    VERCEL: process.env.VERCEL,
    VERCEL_ENV: process.env.VERCEL_ENV,
  },
});
