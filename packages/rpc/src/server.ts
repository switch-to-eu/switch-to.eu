import "server-only";

import { createRouterClient, type AnyRouter, type RouterClient } from "@orpc/server";
import { definePolicy } from "@switch-to-eu/auth-guard/policy";
import { readEnv } from "@switch-to-eu/env";
import { reportRpcError } from "@switch-to-eu/observability/kit/rpc-errors";
import {
  accessGuard,
  createRpcRoute,
  errorBoundary,
  type AccessGuardOptions,
  type ErrorBoundaryOptions,
} from "@switch-to-eu/orpc/server";

import type { RpcContext } from "./context";
import { rpcEnv } from "./env";

export { implement, ORPCError } from "@orpc/server";
export { withRedis, type RedisContext, type RpcContext } from "./context";
export { followChannel } from "./follow-channel";
export { limitCalls, readField, type RateLimit, type RateLimits } from "./rate-limit";

/** The tools have no accounts: no roles, and never a viewer. */
const access: AccessGuardOptions<never, RpcContext> = {
  policy: definePolicy<never>({ roles: {} }),
  viewerFor: () => () => Promise.resolve(null),
};

/** The browser shows its own translated text for each code, not these texts. */
const errors: ErrorBoundaryOptions = {
  internalMessage: "Something went wrong. Please try again later.",
  formMessage: "The input is not valid.",
  report: (error, path) => {
    reportRpcError(error, path.join("."));
  },
};

/** The handler of `app/rpc/[[...rest]]/route.ts`. */
export function createToolRoute(name: string, router: AnyRouter) {
  return createRpcRoute<null, RpcContext, never>({
    name,
    router,
    readSession: () => Promise.resolve(null),
    createContext: ({ headers }) => ({ headers }),
    access,
    errors,
    exposeErrors: readEnv(rpcEnv).NODE_ENV === "development",
  });
}

/** Calls the procedures on the server, without HTTP. The guard and the limits still run. */
export function createServerCaller<R extends AnyRouter>(
  router: R,
  context: RpcContext,
): RouterClient<R> {
  // As an open router, because TypeScript cannot compare the context of the type R.
  const openRouter: AnyRouter = router;
  const client: unknown = createRouterClient(openRouter, {
    context,
    interceptors: [errorBoundary(errors), accessGuard(access)],
  });
  return client as RouterClient<R>;
}
