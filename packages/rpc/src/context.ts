import { os } from "@orpc/server";
import { getRedis, type RedisClientType } from "@switch-to-eu/db/redis";

/** What a request gives to a procedure. A test also gives its own `redis`. */
export interface RpcContext {
  headers: Headers;
  redis?: RedisClientType;
}

/** The context after `withRedis`. */
export interface RedisContext extends RpcContext {
  redis: RedisClientType;
}

/** Gives a handler `context.redis`. */
export const withRedis = os
  .$context<RpcContext>()
  .middleware(async ({ context, next }) =>
    next({ context: { redis: context.redis ?? (await getRedis()) } }),
  );
