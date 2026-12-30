import {
  implement,
  limitCalls,
  readField,
  withRedis,
  type RateLimits,
  type RpcContext,
} from "@switch-to-eu/rpc/server";
import { hashAdminToken } from "@switch-to-eu/db/admin";

import { contract } from "./contract";

const MINUTE = 60_000;

/**
 * Calls during a game. A class of 40 on one network shares an IP address, so
 * the real limit is per quiz and per player or host. The high limit per IP
 * address stops a client that makes up new keys.
 */
function perQuiz(
  prefix: string,
  maxRequests: number,
  getKey: (input: unknown, ip: string) => string,
): RateLimits[string] {
  return [
    { prefix: "quiz-network", windowMs: MINUTE, maxRequests: 3000 },
    {
      prefix,
      windowMs: MINUTE,
      maxRequests,
      key: ({ input, ip }) => `${readField(input, "quizId") ?? ""}:${getKey(input, ip)}`,
    },
  ];
}

/** The limits that the contract names. */
const limits = {
  /** For calls that nobody needs often, such as create. */
  public: [{ prefix: "quiz", windowMs: MINUTE, maxRequests: 20 }],
  /** The key has a hash of the token, so other people can't use up the host's limit. */
  host: perQuiz("quiz-host", 120, (input) => hashAdminToken(readField(input, "adminToken") ?? "")),
  player: perQuiz("quiz-player", 60, (input) => readField(input, "sessionId") ?? ""),
  join: perQuiz("quiz-join", 120, (_input, ip) => ip),
  read: perQuiz("quiz-read", 1200, (_input, ip) => ip),
} satisfies RateLimits;

export const os = implement(contract)
  .$context<RpcContext>()
  .use(withRedis)
  .use(limitCalls(contract, limits));
