/**
 * Vitest `globalSetup` for tests that need a real Redis server.
 *
 * It runs in the main Vitest process. The test workers have no shell
 * environment, so they cannot find a Docker socket that DOCKER_HOST names.
 * The tests read the URL with `getTestRedisUrl()` from `./test-redis`.
 */
import { RedisContainer } from "@testcontainers/redis";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  interface ProvidedContext {
    testRedisUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const container = await new RedisContainer("redis:7-alpine").start();
  project.provide("testRedisUrl", container.getConnectionUrl());
  return async () => {
    await container.stop();
  };
}
