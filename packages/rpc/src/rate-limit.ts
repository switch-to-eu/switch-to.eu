import type { AnyContractRouter } from "@orpc/contract";
import { ORPCError, os } from "@orpc/server";
import { defineInventory } from "@switch-to-eu/auth-guard/access";
import { readEnv } from "@switch-to-eu/env";
import { accessOf, contractInventory, proceduresWithoutAccess } from "@switch-to-eu/orpc/server";

import type { RedisContext } from "./context";
import { rpcEnv } from "./env";

export interface RateLimit {
  /** Two limits with the same prefix and window share a counter for the same key. */
  prefix: string;
  windowMs: number;
  maxRequests: number;
  /**
   * What to count, for example a session or a quiz, so that people on one
   * network do not share a limit. The default is the IP address, also when this
   * returns `undefined`. A client can make up a new key for each call, so also
   * give the procedure a higher limit per IP address.
   */
  key?: (call: { ip: string; input: unknown }) => string | undefined;
}

/** The limits of one app. A procedure names one entry in its contract. */
export type RateLimits = Record<string, readonly RateLimit[]>;

/** A text field of an input that is not validated yet. */
export function readField(input: unknown, field: string): string | undefined {
  if (typeof input !== "object" || input === null) return undefined;
  const value = (input as Record<string, unknown>)[field];
  return typeof value === "string" ? value : undefined;
}

function getIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? headers.get("x-real-ip") ?? "unknown"
  );
}

async function countCall(
  { headers, redis }: RedisContext,
  limit: RateLimit,
  input: unknown,
): Promise<void> {
  const ip = getIp(headers);
  const customKey = limit.key?.({ ip, input });
  // The client can control the custom key, so limit what it can store in Redis.
  const client = customKey ? `key:${customKey.slice(0, 200)}` : ip;
  const key = `ratelimit:${limit.prefix}:${client}:${limit.windowMs}`;

  const count = await redis.incr(key);
  if (count === 1) await redis.pExpire(key, limit.windowMs);
  if (count > limit.maxRequests) {
    throw new ORPCError("TOO_MANY_REQUESTS", {
      message: "Too many requests. Please try again later.",
    });
  }
}

/** Throws when a procedure has no access statement or no known limit. */
function checkContract(contract: AnyContractRouter, limits: RateLimits): void {
  const tree = contract as Parameters<typeof contractInventory>[0];
  const missing = proceduresWithoutAccess(tree);
  if (missing.length > 0) throw new Error(`No access statement: ${missing.join(", ")}`);
  for (const [path, { level }] of Object.entries(defineInventory(contractInventory(tree)))) {
    const name = level.kind === "public" ? level.rateLimit : undefined;
    if (!name || !limits[name]?.length) throw new Error(`No known rate limit: ${path}`);
  }
}

/**
 * Counts each call with the limits that its contract names. It runs before the
 * input schema, so a call with a wrong input also counts. The build fails when a
 * procedure has no limit, because this checks the contract at import.
 */
export function limitCalls(contract: AnyContractRouter, limits: RateLimits) {
  checkContract(contract, limits);
  return os.$context<RedisContext>().middleware(async ({ context, procedure, next }, input) => {
    const { NODE_ENV } = readEnv(rpcEnv);
    if (NODE_ENV === "development" || NODE_ENV === "test") return next();

    const access = accessOf(procedure)?.level;
    const name = access?.kind === "public" ? access.rateLimit : undefined;
    const active = name ? limits[name] : undefined;
    if (!active) throw new Error("This procedure has no rate limit.");
    for (const limit of active) await countCall(context, limit, input);
    return next();
  });
}
