import { createTRPCInit } from "@switch-to-eu/trpc/init";
import { timingProcedure, createRateLimitProcedure } from "@switch-to-eu/trpc/middleware";
import { hashAdminToken } from "@switch-to-eu/db/admin";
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

const WINDOW_MS = 60_000;

/** Strict limit per IP address. For calls that nobody needs often, such as create. */
export const publicProcedure = t.procedure
  .concat(timingProcedure)
  .concat(
    createRateLimitProcedure({
      prefix: "quiz",
      windowMs: WINDOW_MS,
      maxRequests: 20,
    }),
  );

function readField(rawInput: unknown, field: string): string {
  const value = (rawInput as Record<string, unknown> | null | undefined)?.[field];
  return typeof value === "string" ? value : "";
}

/**
 * Calls during a game. A class of 40 on one network shares an IP address, so
 * the real limit is per quiz and per player or host. The high limit per IP
 * address stops a client that makes up new keys.
 */
function gameProcedure(
  prefix: string,
  maxRequests: number,
  getKey: (rawInput: unknown, ip: string) => string,
) {
  return t.procedure
    .concat(timingProcedure)
    .concat(
      createRateLimitProcedure({
        prefix: "quiz-network",
        windowMs: WINDOW_MS,
        maxRequests: 3000,
      }),
    )
    .concat(
      createRateLimitProcedure({
        prefix,
        windowMs: WINDOW_MS,
        maxRequests,
        key: ({ rawInput, ip }) =>
          `${readField(rawInput, "quizId")}:${getKey(rawInput, ip)}`,
      }),
    );
}

/** The key has a hash of the token, so other people can't use up the host's limit. */
export const hostProcedure = gameProcedure("quiz-host", 120, (input) =>
  hashAdminToken(readField(input, "adminToken")),
);

export const playerProcedure = gameProcedure("quiz-player", 60, (input) =>
  readField(input, "sessionId"),
);

export const joinProcedure = gameProcedure("quiz-join", 120, (_input, ip) => ip);

export const readProcedure = gameProcedure("quiz-read", 1200, (_input, ip) => ip);
