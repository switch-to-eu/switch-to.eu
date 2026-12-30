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
  create: [{ prefix: "listy-create", windowMs: MINUTE, maxRequests: 10 }],
  read: [{ prefix: "listy-read", windowMs: MINUTE, maxRequests: 120 }],
  /**
   * People in one house or at one party share an IP address, so the limit is
   * per list. The client picks the list id, so there is also a limit per IP
   * address over all lists.
   */
  change: [
    { prefix: "listy-change-ip", windowMs: MINUTE, maxRequests: 600 },
    {
      prefix: "listy-change",
      windowMs: MINUTE,
      maxRequests: 240,
      key: ({ ip, input }) => {
        const listId = readField(input, "listId") ?? readField(input, "id");
        return listId && `${ip}:${listId}`;
      },
    },
  ],
} satisfies RateLimits;

export const os = implement(contract)
  .$context<RpcContext>()
  .use(withRedis)
  .use(limitCalls(contract, limits));
