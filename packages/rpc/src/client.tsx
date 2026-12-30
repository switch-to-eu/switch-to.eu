"use client";

import type { ReactNode } from "react";
import { ORPCError } from "@orpc/client";
import type { AnyContractRouter } from "@orpc/contract";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { createQueryClient } from "@switch-to-eu/data-live";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";

import { createRpcClient } from "./link";

export { useLive, type LiveStatus } from "./use-live";

/** The browser client of one app: `rpc` for a call, `orpc` for the options of `useQuery` and `useMutation`. */
export function createToolClient<C extends AnyContractRouter>() {
  const rpc = createRpcClient<C>();
  return { rpc, orpc: createTanstackQueryUtils(rpc) };
}

let browserQueryClient: QueryClient | undefined;

/** One client per tab, so that a change of language keeps the data. */
function getQueryClient(): QueryClient {
  if (typeof window === "undefined") return createQueryClient("tool");
  browserQueryClient ??= createQueryClient("tool");
  return browserQueryClient;
}

export function RpcProvider({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={getQueryClient()}>{children}</QueryClientProvider>;
}

/** The code of an answer such as "NOT_FOUND". Undefined when no answer arrived. */
export function getErrorCode(error: unknown): string | undefined {
  return error instanceof ORPCError ? String(error.code) : undefined;
}
