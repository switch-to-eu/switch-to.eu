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

/** The list that a call is about. The input is not validated yet. */
function getListId(rawInput: unknown): string | undefined {
  if (typeof rawInput !== "object" || rawInput === null) return undefined;
  const { listId, id } = rawInput as { listId?: unknown; id?: unknown };
  if (typeof listId === "string") return listId;
  return typeof id === "string" ? id : undefined;
}

const baseProcedure = t.procedure.concat(timingProcedure);

export const createProcedure = baseProcedure.concat(
  createRateLimitProcedure({ prefix: "listy-create", windowMs: MINUTE, maxRequests: 10 }),
);

export const readProcedure = baseProcedure.concat(
  createRateLimitProcedure({ prefix: "listy-read", windowMs: MINUTE, maxRequests: 120 }),
);

/**
 * Changes to a list. People in one house or at one party share an IP address,
 * so the limit is per list. The client picks the list id, so there is also a
 * limit per IP address over all lists.
 */
export const changeProcedure = baseProcedure
  .concat(
    createRateLimitProcedure({ prefix: "listy-change-ip", windowMs: MINUTE, maxRequests: 600 }),
  )
  .concat(
    createRateLimitProcedure({
      prefix: "listy-change",
      windowMs: MINUTE,
      maxRequests: 240,
      key: ({ ip, rawInput }) => {
        const listId = getListId(rawInput);
        return listId && `${ip}:${listId}`;
      },
    }),
  );
