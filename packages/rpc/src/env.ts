import { z } from "zod";

/** The environment that the RPC helpers read. Next and Vercel set these values. */
export const rpcEnv = {
  NODE_ENV: z.enum(["development", "test", "production"]).optional(),
  PORT: z.string().optional(),
  VERCEL_URL: z.string().optional(),
};
