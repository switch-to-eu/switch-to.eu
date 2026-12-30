import {
  implement,
  limitCalls,
  withRedis,
  type RateLimits,
  type RpcContext,
} from "@switch-to-eu/rpc/server";

import { contract } from "./contract";

const MINUTE = 60_000;

/** The limits that the contract names. */
const limits = {
  public: [{ prefix: "eu-scan", windowMs: MINUTE, maxRequests: 30 }],
} satisfies RateLimits;

export const os = implement(contract)
  .$context<RpcContext>()
  .use(withRedis)
  .use(limitCalls(contract, limits));
