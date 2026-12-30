import "server-only";

import { ORPCError } from "@switch-to-eu/rpc/server";
import { headers } from "next/headers";

import type { DomainScan } from "@/lib/types";
import { createCaller } from "@/server/api/root";

/** The stored scan, or null. The rate limit must not break the page. */
export async function getCachedScan(domain: string): Promise<DomainScan | null> {
  try {
    const caller = createCaller({ headers: await headers() });
    return await caller.domain.getCached({ domain });
  } catch (error) {
    if (error instanceof ORPCError && error.code === "TOO_MANY_REQUESTS") {
      return null;
    }
    throw error;
  }
}
