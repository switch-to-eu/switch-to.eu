import {
  implement,
  limitCalls,
  readField,
  withRedis,
  type RateLimits,
  type RpcContext,
} from "@switch-to-eu/rpc/server";

import { contract } from "./contract";

const MINUTE = 60_000;

/** The limits that the contract names. */
const limits = {
  create: [{ prefix: "plotty-create", windowMs: MINUTE, maxRequests: 10 }],
  /** People in one office share an IP address and open the same poll together. */
  read: [{ prefix: "plotty-read", windowMs: MINUTE, maxRequests: 300 }],
  /**
   * The limit is per poll and IP address. The client picks the poll id, so there
   * is also a limit per IP address over all polls.
   */
  change: [
    { prefix: "plotty-change-ip", windowMs: MINUTE, maxRequests: 600 },
    {
      prefix: "plotty-change",
      windowMs: MINUTE,
      maxRequests: 240,
      key: ({ ip, input }) => {
        const pollId = readField(input, "pollId") ?? readField(input, "id");
        return pollId && `${ip}:${pollId}`;
      },
    },
  ],
} satisfies RateLimits;

export const os = implement(contract)
  .$context<RpcContext>()
  .use(withRedis)
  .use(limitCalls(contract, limits));
