import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MockRedis } from "@switch-to-eu/db/mock-redis";
import { z } from "zod";

import { accessOc, publicAccess, type } from "../src/contract";

const mockRedis = new MockRedis();
vi.mock("@switch-to-eu/db/redis", () => ({
  getRedis: () => Promise.resolve(mockRedis),
}));

const { createServerCaller, createToolRoute, implement, limitCalls, readField, withRedis } =
  await import("../src/server");
type RateLimit = import("../src/server").RateLimit;
type RpcContext = import("../src/server").RpcContext;

const contract = {
  ping: accessOc
    .route({ method: "GET" })
    .meta(publicAccess.read("A test.", "ping"))
    .output(type<{ ok: boolean }>()),
  read: accessOc
    .meta(publicAccess.write("A test.", "read"))
    .input(z.object({ id: z.string().max(5) }))
    .output(type<{ ok: boolean }>()),
};

const WINDOW_MS = 60_000;

function buildRouter(ping: RateLimit, read: RateLimit[] = [ping]) {
  const os = implement(contract)
    .$context<RpcContext>()
    .use(withRedis)
    .use(limitCalls(contract, { ping: [ping], read }));
  return os.router({
    ping: os.ping.handler(() => ({ ok: true })),
    read: os.read.handler(({ input }) => {
      if (input.id === "crash") throw new Error("secret detail");
      return { ok: true };
    }),
  });
}

const limit = (change: Partial<RateLimit> = {}): RateLimit => ({
  prefix: "test",
  windowMs: WINDOW_MS,
  maxRequests: 5,
  ...change,
});

const call = (router: ReturnType<typeof buildRouter>, headers: HeadersInit) =>
  createServerCaller(router, { headers: new Headers(headers) });

const from = (ip: string) => ({ "x-forwarded-for": ip });

async function times(count: number, run: () => Promise<unknown>) {
  for (let i = 0; i < count; i++) await run();
}

const refused = { code: "TOO_MANY_REQUESTS" };

beforeEach(() => {
  mockRedis._clear();
  // A development or test run has no limits.
  vi.stubEnv("NODE_ENV", "production");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("rate limits", () => {
  it("counts per IP address and refuses the call after the limit", async () => {
    const router = buildRouter(limit());
    await times(5, () => call(router, from("10.0.0.1")).ping());

    await expect(call(router, from("10.0.0.1")).ping()).rejects.toMatchObject(refused);
    await expect(call(router, from("10.0.0.2")).ping()).resolves.toEqual({
      ok: true,
    });
  });

  it.each([
    ["the first forwarded address", from("1.1.1.1, 10.0.0.1"), from("1.1.1.1")],
    ["x-real-ip", { "x-real-ip": "5.6.7.8" }, from("5.6.7.8")],
    ["one shared counter without an address", {}, {}],
  ])("uses %s", async (_name, headers, same) => {
    const router = buildRouter(limit());
    await times(5, () => call(router, headers).ping());

    await expect(call(router, same).ping()).rejects.toMatchObject(refused);
    await expect(call(router, from("9.9.9.9")).ping()).resolves.toBeDefined();
  });

  it("keeps the prefixes and the windows apart", async () => {
    const ip = from("1.1.1.1");
    await times(5, () => call(buildRouter(limit()), ip).ping());

    for (const other of [{ prefix: "other" }, { windowMs: 10_000 }]) {
      await expect(call(buildRouter(limit(other)), ip).ping()).resolves.toBeDefined();
    }
  });

  it("counts per key, also from other addresses, and also for a wrong input", async () => {
    const router = buildRouter(limit(), [
      limit({
        prefix: "read",
        maxRequests: 2,
        key: ({ input }) => readField(input, "id"),
      }),
    ]);
    const read = (ip: string, id: string) => call(router, from(ip)).read({ id });

    await read("1.1.1.1", "a");
    await read("2.2.2.2", "a");
    await expect(read("3.3.3.3", "a")).rejects.toMatchObject(refused);
    await expect(read("3.3.3.3", "b")).resolves.toBeDefined();

    const tooLong = "too long";
    await times(2, () =>
      expect(read("4.4.4.4", tooLong)).rejects.toMatchObject({
        code: "FORM_VALIDATION",
      }),
    );
    await expect(read("4.4.4.4", tooLong)).rejects.toMatchObject(refused);
  });

  it("does not mix a key with an IP address of the same text", async () => {
    const router = buildRouter(limit({ maxRequests: 1 }), [
      limit({ maxRequests: 1, key: () => "1.1.1.1" }),
    ]);
    await call(router, from("9.9.9.9")).read({ id: "a" });
    await expect(call(router, from("1.1.1.1")).ping()).resolves.toBeDefined();
  });

  it.each(["development", "test"])("has no limit in %s", async (nodeEnv) => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    const router = buildRouter(limit({ maxRequests: 1 }));
    await times(3, () => call(router, from("1.1.1.1")).ping());
  });

  it("refuses a contract that names an unknown limit", () => {
    expect(() => limitCalls(contract, { ping: [limit()] })).toThrow("No known rate limit: read");
  });
});

describe("the route", () => {
  const send = (path: string, init: RequestInit = {}) =>
    createToolRoute(
      "test",
      buildRouter(limit()),
    )(new Request(`http://localhost/rpc/${path}`, init));
  const csrf = { "x-csrf-token": "orpc" };

  it("refuses a call without the header against cross-site requests", async () => {
    expect((await send("ping")).status).toBe(403);
    expect((await send("ping", { headers: csrf })).status).toBe(200);
  });

  it("answers an unexpected error without its text, and logs it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await send("read", {
      method: "POST",
      headers: { ...csrf, "content-type": "application/json" },
      body: JSON.stringify({ json: { id: "crash" } }),
    });

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("secret detail");
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
