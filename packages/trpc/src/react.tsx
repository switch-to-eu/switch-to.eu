"use client";

import { type QueryClient } from "@tanstack/react-query";
import { readEnv } from "@switch-to-eu/env";
import { trpcEnv } from "./env";
import { createQueryClient } from "./query-client";

let clientQueryClientSingleton: QueryClient | undefined = undefined;

export function getQueryClient() {
  if (typeof window === "undefined") return createQueryClient();
  clientQueryClientSingleton ??= createQueryClient();
  return clientQueryClientSingleton;
}

export function getBaseUrl() {
  if (typeof window !== "undefined") return window.location.origin;
  const { VERCEL_URL, PORT } = readEnv(trpcEnv);
  if (VERCEL_URL) return `https://${VERCEL_URL}`;
  return `http://localhost:${PORT ?? 3000}`;
}

export { createTRPCReact } from "@trpc/react-query";
