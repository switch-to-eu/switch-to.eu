import { describe, it, expect, beforeEach, vi } from "vitest";
import { MockRedis } from "@switch-to-eu/db/mock-redis";
import { hashAdminToken } from "@switch-to-eu/db/admin";

// Shared mock instance — reset between tests
const mockRedis = new MockRedis();

// Mock the redis module so getRedis() returns our mock
vi.mock("@switch-to-eu/db/redis", () => ({
  // eslint-disable-next-line @typescript-eslint/require-await -- the mock keeps the async signature of the real function.
  getRedis: async () => mockRedis,
  // eslint-disable-next-line @typescript-eslint/require-await -- the mock keeps the async signature of the real function.
  getRedisSubscriber: async () => mockRedis,
}));

// Import after mocks are set up
const { createCaller } = await import("@/server/api/root");

function getCaller() {
  return createCaller({ redis: mockRedis as never, headers: new Headers() });
}

/** Seed a list directly in the mock Redis and return the admin token */
async function seedList(
  id: string,
  opts: { adminToken?: string; expired?: boolean; preset?: string } = {},
) {
  const adminToken = opts.adminToken ?? "test-admin-token";
  const expiresAt = opts.expired
    ? new Date(Date.now() - 86_400_000).toISOString()
    : new Date(Date.now() + 30 * 86_400_000).toISOString();

  await mockRedis.hSet(`list:${id}`, {
    encryptedData: "encrypted-list-data",
    adminToken: hashAdminToken(adminToken),
    preset: opts.preset ?? "plain",
    createdAt: new Date().toISOString(),
    expiresAt,
    version: "1",
  });

  return adminToken;
}

/** Seed an item for a list */
async function seedItem(listId: string, itemId: string, opts: { completed?: boolean } = {}) {
  const now = new Date().toISOString();
  await mockRedis.hSet(`list:${listId}:item:${itemId}`, {
    encryptedItem: "encrypted-item-data",
    completed: opts.completed ? "true" : "false",
    version: "1",
    createdAt: now,
    updatedAt: now,
  });
  await mockRedis.sAdd(`list:${listId}:items`, itemId);
}

describe("list router", () => {
  beforeEach(() => {
    mockRedis._clear();
  });

  // --- create ---

  describe("create", () => {
    it("creates a list and returns id + admin token", async () => {
      const caller = getCaller();
      const result = await caller.list.create({
        encryptedData: "test-encrypted-data",
        preset: "plain",
      });

      expect(result.list.id).toHaveLength(10);
      expect(result.list.encryptedData).toBe("test-encrypted-data");
      expect(result.list.preset).toBe("plain");
      expect(result.list.version).toBe(1);
      expect(result.adminToken).toBeDefined();
      expect(result.adminToken.length).toBeGreaterThan(0);
    });

    it("stores hashed admin token in Redis, not plaintext", async () => {
      const caller = getCaller();
      const result = await caller.list.create({
        encryptedData: "test-data",
        preset: "shopping",
      });

      const stored = mockRedis._getHash(`list:${result.list.id}`);
      expect(stored).toBeDefined();
      expect(stored!.adminToken).not.toBe(result.adminToken);
      expect(stored!.adminToken).toBe(hashAdminToken(result.adminToken));
    });

    it("stores preset in Redis", async () => {
      const caller = getCaller();
      const result = await caller.list.create({
        encryptedData: "test-data",
        preset: "potluck",
      });

      const stored = mockRedis._getHash(`list:${result.list.id}`);
      expect(stored!.preset).toBe("potluck");
    });

    it("uses default 30-day expiry when none provided", async () => {
      const caller = getCaller();
      const before = Date.now();
      const result = await caller.list.create({
        encryptedData: "test-data",
        preset: "plain",
      });

      const expiresAt = new Date(result.list.expiresAt).getTime();
      // setDate() adds calendar days, not exact 24h periods — DST can shift by ±1h
      const thirtyDays = 30 * 24 * 60 * 60 * 1000;
      const dstMargin = 2 * 60 * 60 * 1000; // 2 hours
      expect(expiresAt).toBeGreaterThanOrEqual(before + thirtyDays - dstMargin);
      expect(expiresAt).toBeLessThanOrEqual(Date.now() + thirtyDays + dstMargin);
    });
  });

  // --- get ---

  describe("get", () => {
    it("returns list with items", async () => {
      await seedList("ABCDEFGH12");
      await seedItem("ABCDEFGH12", "ITEM0001");

      const caller = getCaller();
      const result = await caller.list.get({ id: "ABCDEFGH12" });

      expect(result.list.id).toBe("ABCDEFGH12");
      expect(result.list.encryptedData).toBe("encrypted-list-data");
      expect(result.items).toHaveLength(1);
      expect(result.items[0]!.id).toBe("ITEM0001");
      expect(result.items[0]!.encryptedItem).toBe("encrypted-item-data");
    });

    it("throws NOT_FOUND for non-existent list", async () => {
      const caller = getCaller();
      await expect(
        caller.list.get({ id: "ZZZZZZZZZZ" }),
      ).rejects.toThrow("List not found");
    });

    it("throws BAD_REQUEST for expired list", async () => {
      await seedList("EXPIRED123", { expired: true });

      const caller = getCaller();
      await expect(
        caller.list.get({ id: "EXPIRED123" }),
      ).rejects.toThrow("List has expired");
    });
  });

  // --- addItem ---

  describe("addItem", () => {
    it("adds an item to the list", async () => {
      await seedList("ADDITEM001");

      const caller = getCaller();
      const result = await caller.list.addItem({
        listId: "ADDITEM001",
        encryptedItem: "my-encrypted-item",
      });

      expect(result.id).toHaveLength(8);
      expect(result.encryptedItem).toBe("my-encrypted-item");
      expect(result.completed).toBe(false);
      expect(result.version).toBe(1);
    });

    it("enforces 500 item cap", async () => {
      await seedList("CAPLIST001");
      // Fill up items set to 500
      const items = Array.from({ length: 500 }, (_, i) => `item${i}`);
      for (const item of items) {
        await mockRedis.sAdd("list:CAPLIST001:items", item);
      }

      const caller = getCaller();
      await expect(
        caller.list.addItem({
          listId: "CAPLIST001",
          encryptedItem: "one-too-many",
        }),
      ).rejects.toThrow("maximum number of items");
    });
  });

  // --- updateItem ---

  describe("updateItem", () => {
    it("updates item encrypted data", async () => {
      await seedList("UPDITEM001");
      await seedItem("UPDITEM001", "ITEMUPD1");

      const caller = getCaller();
      const result = await caller.list.updateItem({
        listId: "UPDITEM001",
        itemId: "ITEMUPD1",
        encryptedItem: "updated-encrypted-data",
      });

      expect(result.encryptedItem).toBe("updated-encrypted-data");
      expect(result.version).toBe(2);
    });

    it("rejects version conflict", async () => {
      await seedList("UPDITEM002");
      await seedItem("UPDITEM002", "ITEMUPD2");
      // Bump version to 3
      await mockRedis.hSet("list:UPDITEM002:item:ITEMUPD2", { version: "3" });

      const caller = getCaller();
      await expect(
        caller.list.updateItem({
          listId: "UPDITEM002",
          itemId: "ITEMUPD2",
          encryptedItem: "data",
          expectedVersion: 1,
        }),
      ).rejects.toThrow("modified");
    });

    it("throws NOT_FOUND for missing item", async () => {
      await seedList("UPDITEM003");

      const caller = getCaller();
      await expect(
        caller.list.updateItem({
          listId: "UPDITEM003",
          itemId: "NOEXIST1",
          encryptedItem: "data",
        }),
      ).rejects.toThrow("Item not found");
    });
  });

  // --- toggleItem ---

  describe("toggleItem", () => {
    it("toggles item completion", async () => {
      await seedList("TOGLIST001");
      await seedItem("TOGLIST001", "TOGITEM1");

      const caller = getCaller();
      const result = await caller.list.toggleItem({
        listId: "TOGLIST001",
        itemId: "TOGITEM1",
        completed: true,
      });

      expect(result.completed).toBe(true);

      // Verify in Redis
      const stored = mockRedis._getHash("list:TOGLIST001:item:TOGITEM1");
      expect(stored!.completed).toBe("true");
    });

    it("throws NOT_FOUND for missing item", async () => {
      await seedList("TOGLIST002");

      const caller = getCaller();
      await expect(
        caller.list.toggleItem({
          listId: "TOGLIST002",
          itemId: "NOEXIST1",
          completed: true,
        }),
      ).rejects.toThrow("Item not found");
    });
  });

  // --- removeItem ---

  describe("removeItem", () => {
    it("removes an item from the list", async () => {
      await seedList("REMLIST001");
      await seedItem("REMLIST001", "REMITEM1");

      const caller = getCaller();
      const result = await caller.list.removeItem({
        listId: "REMLIST001",
        itemId: "REMITEM1",
      });

      expect(result.message).toContain("removed");

      // Verify deleted from Redis
      expect(mockRedis._getHash("list:REMLIST001:item:REMITEM1")).toBeUndefined();
      const itemSet = mockRedis._getSet("list:REMLIST001:items");
      expect(itemSet?.has("REMITEM1")).toBeFalsy();
    });
  });

  // --- updateList ---

  describe("updateList", () => {
    it("updates encrypted data with valid admin token", async () => {
      const adminToken = await seedList("UPDLIST001");

      const caller = getCaller();
      const result = await caller.list.updateList({
        id: "UPDLIST001",
        adminToken,
        encryptedData: "new-encrypted-data",
      });

      expect(result.id).toBe("UPDLIST001");
      expect(result.encryptedData).toBe("new-encrypted-data");
      expect(result.version).toBe(2);

      // Verify persisted in Redis
      const stored = mockRedis._getHash("list:UPDLIST001");
      expect(stored!.encryptedData).toBe("new-encrypted-data");
      expect(stored!.version).toBe("2");
    });

    it("rejects invalid admin token", async () => {
      await seedList("UPDLIST002");

      const caller = getCaller();
      await expect(
        caller.list.updateList({
          id: "UPDLIST002",
          adminToken: "wrong-token",
          encryptedData: "new-data",
        }),
      ).rejects.toThrow("invalid admin token");
    });

    it("preserves preset and other fields after update", async () => {
      await seedList("UPDLIST003", { preset: "shopping" });

      const caller = getCaller();
      const result = await caller.list.updateList({
        id: "UPDLIST003",
        adminToken: "test-admin-token",
        encryptedData: "updated-settings-data",
      });

      expect(result.preset).toBe("shopping");
      expect(result.encryptedData).toBe("updated-settings-data");
    });

    it("bumps version on each update", async () => {
      const adminToken = await seedList("UPDLIST004");

      const caller = getCaller();
      const r1 = await caller.list.updateList({
        id: "UPDLIST004",
        adminToken,
        encryptedData: "data-v2",
      });
      expect(r1.version).toBe(2);

      const r2 = await caller.list.updateList({
        id: "UPDLIST004",
        adminToken,
        encryptedData: "data-v3",
      });
      expect(r2.version).toBe(3);
    });

    it("throws NOT_FOUND for non-existent list", async () => {
      const caller = getCaller();
      await expect(
        caller.list.updateList({
          id: "ZZZZZZZZZZ",
          adminToken: "any-token",
          encryptedData: "data",
        }),
      ).rejects.toThrow("List not found");
    });
  });

  // --- delete ---

  describe("delete", () => {
    it("deletes list and all item keys", async () => {
      const adminToken = await seedList("DELLIST001");
      await seedItem("DELLIST001", "DELITEM1");
      await seedItem("DELLIST001", "DELITEM2");

      const caller = getCaller();
      const result = await caller.list.delete({
        id: "DELLIST001",
        adminToken,
      });

      expect(result.message).toContain("deleted");

      // All keys should be gone
      expect(mockRedis._getHash("list:DELLIST001")).toBeUndefined();
      expect(mockRedis._getSet("list:DELLIST001:items")).toBeUndefined();
      expect(mockRedis._getHash("list:DELLIST001:item:DELITEM1")).toBeUndefined();
      expect(mockRedis._getHash("list:DELLIST001:item:DELITEM2")).toBeUndefined();
    });

    it("rejects invalid admin token", async () => {
      await seedList("DELLIST002");

      const caller = getCaller();
      await expect(
        caller.list.delete({
          id: "DELLIST002",
          adminToken: "wrong-token",
        }),
      ).rejects.toThrow("invalid admin token");
    });
  });

  // --- item ids chosen by the client ---

  describe("addItem with an id", () => {
    it("keeps the id from the client and refuses it a second time", async () => {
      await seedList("ABCDEFGH12");
      const caller = getCaller();
      const input = { listId: "ABCDEFGH12", itemId: "ITEM0001", encryptedItem: "one" };

      expect((await caller.list.addItem(input)).id).toBe("ITEM0001");
      await expect(
        caller.list.addItem({ ...input, encryptedItem: "two" }),
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(mockRedis._getHash("list:ABCDEFGH12:item:ITEM0001")!.encryptedItem).toBe("one");
    });
  });

  // --- clearCompleted + restoreItems ---

  describe("clearCompleted", () => {
    it("removes the given items only when they are still completed", async () => {
      await seedList("ABCDEFGH12");
      await seedItem("ABCDEFGH12", "DONE0001", { completed: true });
      await seedItem("ABCDEFGH12", "DONE0002", { completed: true });
      await seedItem("ABCDEFGH12", "PEN00001");

      const caller = getCaller();
      const result = await caller.list.clearCompleted({
        listId: "ABCDEFGH12",
        itemIds: ["DONE0001", "PEN00001"],
      });

      expect(result.removedIds).toEqual(["DONE0001"]);
      const { items } = await caller.list.get({ id: "ABCDEFGH12" });
      expect(items.map((i) => i.id).sort()).toEqual(["DONE0002", "PEN00001"]);
    });
  });

  describe("restoreItems", () => {
    it("puts a removed item back in its place and state", async () => {
      await seedList("ABCDEFGH12");
      const caller = getCaller();
      await caller.list.addItem({ listId: "ABCDEFGH12", itemId: "ITEM0001", encryptedItem: "one" });
      const first = await caller.list.toggleItem({
        listId: "ABCDEFGH12",
        itemId: "ITEM0001",
        completed: true,
      });
      await new Promise((resolve) => setTimeout(resolve, 5));
      await caller.list.addItem({ listId: "ABCDEFGH12", itemId: "ITEM0002", encryptedItem: "two" });
      await caller.list.removeItem({ listId: "ABCDEFGH12", itemId: "ITEM0001" });

      await caller.list.restoreItems({
        listId: "ABCDEFGH12",
        items: [
          {
            id: first.id,
            encryptedItem: first.encryptedItem,
            completed: first.completed,
            version: first.version,
            createdAt: first.createdAt,
          },
        ],
      });

      const { items } = await caller.list.get({ id: "ABCDEFGH12" });
      expect(items.map((i) => i.id)).toEqual(["ITEM0001", "ITEM0002"]);
      expect(items[0]).toMatchObject({ encryptedItem: "one", completed: true });
      expect(mockRedis._getTtl("list:ABCDEFGH12:item:ITEM0001")).toBeGreaterThan(0);
    });

    it("does not overwrite an item that is on the list", async () => {
      await seedList("ABCDEFGH12");
      await seedItem("ABCDEFGH12", "ITEM0001");
      const result = await getCaller().list.restoreItems({
        listId: "ABCDEFGH12",
        items: [
          {
            id: "ITEM0001",
            encryptedItem: "other",
            completed: true,
            version: 1,
            createdAt: new Date().toISOString(),
          },
        ],
      });
      expect(result.items).toEqual([]);
      expect(mockRedis._getHash("list:ABCDEFGH12:item:ITEM0001")!.encryptedItem).toBe(
        "encrypted-item-data",
      );
    });
  });

  // --- verifyAdmin ---

  describe("verifyAdmin", () => {
    it("tells a valid token from a wrong one", async () => {
      const adminToken = await seedList("ABCDEFGH12");
      const caller = getCaller();
      expect(await caller.list.verifyAdmin({ id: "ABCDEFGH12", adminToken })).toEqual({
        valid: true,
      });
      expect(
        await caller.list.verifyAdmin({ id: "ABCDEFGH12", adminToken: "wrong" }),
      ).toEqual({ valid: false });
    });
  });

  // --- expiry ---

  it("keeps a list in Redis until its expiry date, without extra days", async () => {
    const { list } = await getCaller().list.create({
      encryptedData: "data",
      preset: "plain",
      expirationDays: 7,
    });
    const secondsLeft = (new Date(list.expiresAt).getTime() - Date.now()) / 1000;
    expect(Math.abs(mockRedis._getTtl(`list:${list.id}`)! - secondsLeft)).toBeLessThan(5);
  });

  // --- subscribe ---

  describe("subscribe", () => {
    it("sends NOT_FOUND to open pages when the list is deleted", async () => {
      const adminToken = await seedList("ABCDEFGH12");
      let listener: ((message: string) => void) | undefined;
      const unsubscribe = vi.fn(() => Promise.resolve());
      Object.assign(mockRedis, {
        subscribe: (_channel: string, callback: typeof listener) => {
          listener = callback;
          return Promise.resolve();
        },
        unsubscribe,
      });
      const publish = vi
        .spyOn(mockRedis, "publish")
        .mockImplementation((_channel, message) => {
          listener?.(message);
          return Promise.resolve(1);
        });

      const caller = getCaller();
      const stream = await caller.list.subscribe({ id: "ABCDEFGH12" });
      const updates = stream[Symbol.asyncIterator]();
      expect((await updates.next()).value).toMatchObject({ list: { id: "ABCDEFGH12" } });

      const next = updates.next();
      await caller.list.delete({ id: "ABCDEFGH12", adminToken });
      await expect(next).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect(unsubscribe).toHaveBeenCalled();
      publish.mockRestore();
    });
  });

  // --- rate limits (skipped outside production) ---

  describe("rate limits", () => {
    const callerFrom = (ip: string) =>
      createCaller({
        redis: mockRedis as never,
        headers: new Headers({ "x-forwarded-for": ip }),
      });

    beforeEach(() => {
      vi.stubEnv("NODE_ENV", "production");
      return () => vi.unstubAllEnvs();
    });

    it("lets people on one network tick off more than 30 items in a minute", async () => {
      await seedList("ABCDEFGH12");
      await seedItem("ABCDEFGH12", "ITEM0001");
      const caller = callerFrom("10.0.0.1");
      for (let i = 0; i < 240; i++) {
        await caller.list.toggleItem({
          listId: "ABCDEFGH12",
          itemId: "ITEM0001",
          completed: i % 2 === 0,
        });
      }
      const input = { listId: "ABCDEFGH12", itemId: "ITEM0001", completed: true };
      await expect(caller.list.toggleItem(input)).rejects.toMatchObject({
        code: "TOO_MANY_REQUESTS",
      });
      await expect(callerFrom("10.0.0.2").list.toggleItem(input)).resolves.toBeDefined();
    });

    it("counts changes per list", async () => {
      await seedList("ABCDEFGH12");
      await seedList("ABCDEFGH34");
      const caller = callerFrom("10.0.0.1");
      for (let i = 0; i < 240; i++) {
        await caller.list.addItem({ listId: "ABCDEFGH12", encryptedItem: "x" });
      }
      await expect(
        caller.list.addItem({ listId: "ABCDEFGH34", encryptedItem: "x" }),
      ).resolves.toBeDefined();
    });

    it("has a strict limit for new lists", async () => {
      const caller = callerFrom("10.0.0.1");
      const input = { encryptedData: "x", preset: "plain" } as const;
      for (let i = 0; i < 10; i++) await caller.list.create(input);
      await expect(caller.list.create(input)).rejects.toMatchObject({
        code: "TOO_MANY_REQUESTS",
      });
    });
  });
});
