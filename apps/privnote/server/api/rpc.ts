import {
  implement,
  limitCalls,
  readField,
  withRedis,
  type RateLimit,
  type RpcContext,
} from "@switch-to-eu/rpc/server";

import { contract } from "./contract";

const WINDOW_MS = 60_000;

const perAddress: RateLimit = {
  prefix: "privnote",
  windowMs: WINDOW_MS,
  maxRequests: 20,
};

/** The limits that the contract names. */
const limits = {
  public: [perAddress],
  /** Also limited per note, so nobody can guess a password from many addresses. */
  read: [
    perAddress,
    {
      prefix: "privnote:read",
      windowMs: WINDOW_MS,
      maxRequests: 10,
      key: ({ input }) => readField(input, "id"),
    },
  ],
} satisfies Record<string, RateLimit[]>;

export const os = implement(contract)
  .$context<RpcContext>()
  .use(withRedis)
  .use(limitCalls(contract, limits));
