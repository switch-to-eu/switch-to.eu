/**
 * The URL of the Redis container that `./test-redis-setup` started.
 *
 * Usage:
 *   // vitest.redis.config.ts
 *   test: { globalSetup: ["@switch-to-eu/db/test-redis-setup"] }
 *
 *   // <subject>.db.test.ts
 *   vi.stubEnv("REDIS_URL", getTestRedisUrl());
 */
import { inject } from "vitest";
import type {} from "./test-redis-setup";

export function getTestRedisUrl(): string {
  return inject("testRedisUrl");
}
