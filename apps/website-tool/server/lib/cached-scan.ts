import "server-only";

import { TRPCError } from "@trpc/server";

import type { DomainScan } from "@/lib/types";
import { api } from "@/server/api/trpc-server";

/** The stored scan, or null. The rate limit must not break the page. */
export async function getCachedScan(
  domain: string,
): Promise<DomainScan | null> {
  try {
    return await api.domain.getCached({ domain });
  } catch (error) {
    if (error instanceof TRPCError && error.code === "TOO_MANY_REQUESTS") {
      return null;
    }
    throw error;
  }
}
