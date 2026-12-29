import { readEnv } from "@switch-to-eu/env";
import { trpcEnv } from "./env";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";

/**
 * Shared tRPC instance for defining reusable middleware plugins.
 * Apps compose these onto their own procedures via `.concat()`.
 *
 * Context declares the minimal shape required by shared middleware.
 * Apps must provide a context that structurally matches this.
 */
const t = initTRPC
  .context<{
    headers: Headers;
    redis: {
      incr: (key: string) => Promise<number>;
      pExpire: (key: string, ms: number) => Promise<unknown>;
    };
  }>()
  .create({
    transformer: superjson,
  });

/**
 * Timing procedure — adds artificial delay in development.
 * Compose onto your procedure with `.concat(timingProcedure)`.
 */
export const timingProcedure = t.procedure.use(async ({ next }) => {
  if (readEnv(trpcEnv).NODE_ENV === "development") {
    const waitMs = Math.floor(Math.random() * 400) + 100;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  return next();
});

interface RateLimitKeyOptions {
  /** IP address of the client, or "unknown" */
  ip: string;
  /** Input of the call before validation. It comes from the client: check its shape. */
  rawInput: unknown;
  headers: Headers;
}

/**
 * Creates a rate-limiting procedure that counts calls per window in Redis.
 * Compose onto your procedure with `.concat(createRateLimitProcedure({...}))`.
 *
 * The limit is per IP address. Pass `key` to count something else, for example a
 * session or a quiz, so that people on one network do not share a limit. Return
 * `undefined` to use the IP address. A client can make up a new key for each
 * call, so also keep a higher limit per IP address on the same procedure.
 *
 * Two limits with the same `prefix` and `windowMs` share a counter for the same key.
 */
export function createRateLimitProcedure(opts: {
  prefix: string;
  windowMs: number;
  maxRequests: number;
  key?: (opts: RateLimitKeyOptions) => string | undefined;
}) {
  return t.procedure.use(async ({ ctx, next, getRawInput }) => {
    const { NODE_ENV } = readEnv(trpcEnv);
    if (NODE_ENV === "development" || NODE_ENV === "test") return next();

    const ip =
      ctx.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      ctx.headers.get("x-real-ip") ??
      "unknown";
    const customKey =
      opts.key &&
      opts.key({ ip, rawInput: await getRawInput(), headers: ctx.headers });
    // The client can control the custom key, so limit what it can store in Redis.
    const client = customKey ? `key:${customKey.slice(0, 200)}` : ip;
    const key = `ratelimit:${opts.prefix}:${client}:${opts.windowMs}`;

    const current = await ctx.redis.incr(key);
    if (current === 1) {
      await ctx.redis.pExpire(key, opts.windowMs);
    }

    if (current > opts.maxRequests) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "Too many requests. Please try again later.",
      });
    }

    return next();
  });
}
