/**
 * YOU PROBABLY DON'T NEED TO EDIT THIS FILE, UNLESS:
 * 1. You want to modify request context (see Part 1).
 * 2. You want to create a new middleware or type of procedure (see Part 3).
 *
 * TL;DR - This is where all the tRPC server stuff is created and plugged in. The pieces you will
 * need to use are documented accordingly near the end.
 */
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

const MINUTE = 60_000;

const baseProcedure = t.procedure.concat(timingProcedure);

/** The poll that a call is about. The input is not validated yet. */
function getPollId(rawInput: unknown): string | undefined {
  if (typeof rawInput !== "object" || rawInput === null) return undefined;
  const { id, pollId } = rawInput as { id?: unknown; pollId?: unknown };
  if (typeof pollId === "string") return pollId;
  return typeof id === "string" ? id : undefined;
}

export const createProcedure = baseProcedure.concat(
  createRateLimitProcedure({ prefix: "plotty-create", windowMs: MINUTE, maxRequests: 10 }),
);

// People in one office share an IP address and open the same poll together.
export const readProcedure = baseProcedure.concat(
  createRateLimitProcedure({ prefix: "plotty-read", windowMs: MINUTE, maxRequests: 300 }),
);

/**
 * Votes and changes to a poll. The limit is per poll and IP address. The client
 * picks the poll id, so there is also a limit per IP address over all polls.
 */
export const changeProcedure = baseProcedure
  .concat(
    createRateLimitProcedure({ prefix: "plotty-change-ip", windowMs: MINUTE, maxRequests: 600 }),
  )
  .concat(
    createRateLimitProcedure({
      prefix: "plotty-change",
      windowMs: MINUTE,
      maxRequests: 240,
      key: ({ ip, rawInput }) => {
        const pollId = getPollId(rawInput);
        return pollId && `${ip}:${pollId}`;
      },
    }),
  );
