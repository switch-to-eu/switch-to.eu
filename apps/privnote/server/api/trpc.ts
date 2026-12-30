import { createTRPCInit } from "@switch-to-eu/trpc/init";
import { timingProcedure, createRateLimitProcedure } from "@switch-to-eu/trpc/middleware";
import { getRedis } from "@switch-to-eu/db/redis";

export const createTRPCContext = async (opts: { headers: Headers }) => {
  const redis = await getRedis();
  return {
    redis,
    ...opts,
  };
};

const t = createTRPCInit(createTRPCContext);

export const createCallerFactory = t.createCallerFactory;
export const createTRPCRouter = t.router;

export const publicProcedure = t.procedure
  .concat(timingProcedure)
  .concat(
    createRateLimitProcedure({
      prefix: "privnote",
      windowMs: 60_000,
      maxRequests: 20,
    }),
  );

/** Reading also has a limit per note, against password guesses from many addresses. */
export const readProcedure = publicProcedure.concat(
  createRateLimitProcedure({
    prefix: "privnote:read",
    windowMs: 60_000,
    maxRequests: 10,
    key: ({ rawInput }) => {
      const id = (rawInput as { id?: unknown } | undefined)?.id;
      return typeof id === "string" ? id : undefined;
    },
  }),
);
