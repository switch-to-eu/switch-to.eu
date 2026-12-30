import { followChannel, ORPCError } from "@switch-to-eu/rpc/server";
import { randomInt } from "crypto";
import type { RedisClientType } from "@switch-to-eu/db/redis";

import { MAX_ITEMS_PER_LIST } from "@/server/api/contract";
import { os } from "@/server/api/rpc";
import { generateAdminToken, hashAdminToken, verifyAdminToken } from "@switch-to-eu/db/admin";
import { calculateTTLSeconds, calculateExpirationDate } from "@switch-to-eu/db/expiration";
import type {
  RedisListHash,
  RedisItemHash,
  ListResponse,
  ItemResponse,
  ListWithItemsResponse,
} from "@/lib/types";

// --- Utility functions ---

function generateListId(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  return Array.from({ length: 10 }, () => chars[randomInt(chars.length)]!).join("");
}

function generateItemId(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  return Array.from({ length: 8 }, () => chars[randomInt(chars.length)]!).join("");
}

/** A list stays in Redis until the date on the page, without extra days. */
function listTTL(expiresAt: string): number {
  return calculateTTLSeconds(expiresAt, 0);
}

/** Fetch and validate a list exists and is not expired */
async function getValidList(redis: RedisClientType, id: string): Promise<RedisListHash> {
  const list = (await redis.hGetAll(`list:${id}`)) as unknown as RedisListHash;

  if (!list || !list.encryptedData) {
    throw new ORPCError("NOT_FOUND", { message: "List not found" });
  }

  if (new Date(list.expiresAt) < new Date()) {
    throw new ORPCError("BAD_REQUEST", { message: "List has expired" });
  }

  return list;
}

function toItemResponse(id: string, item: RedisItemHash): ItemResponse {
  return {
    id,
    encryptedItem: item.encryptedItem,
    completed: item.completed === "true",
    version: parseInt(item.version, 10) || 1,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

/** Fetch all items for a list, sorted by createdAt */
async function getListItems(redis: RedisClientType, listId: string): Promise<ItemResponse[]> {
  const itemIds = await redis.sMembers(`list:${listId}:items`);
  if (!itemIds.length) return [];

  const hashes = await Promise.all(
    itemIds.map((itemId) => redis.hGetAll(`list:${listId}:item:${itemId}`)),
  );

  const items: ItemResponse[] = [];
  itemIds.forEach((itemId, index) => {
    const item = hashes[index] as unknown as RedisItemHash;
    if (item?.encryptedItem) items.push(toItemResponse(itemId, item));
  });

  // Sort by creation time (oldest first)
  items.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  return items;
}

/** Publish an update notification to the list's Pub/Sub channel */
async function publishListUpdate(redis: RedisClientType, listId: string): Promise<void> {
  await redis.publish(`list:channel:${listId}`, "updated");
}

/** Fetch the full list state (for subscriptions) */
async function fetchFullListState(
  redis: RedisClientType,
  id: string,
): Promise<ListWithItemsResponse> {
  const list = await getValidList(redis, id);
  const items = await getListItems(redis, id);
  return {
    list: {
      id,
      encryptedData: list.encryptedData,
      preset: list.preset,
      createdAt: list.createdAt,
      expiresAt: list.expiresAt,
      version: parseInt(list.version, 10) || 1,
    },
    items,
  };
}

// --- Router ---

export const listRouter = os.list.router({
  create: os.list.create.handler(async ({ context, input }) => {
    const listId = generateListId();
    const adminToken = generateAdminToken();
    const now = new Date().toISOString();
    const expiresAt = calculateExpirationDate(new Date(), input.expirationDays ?? 30).toISOString();
    const ttl = listTTL(expiresAt);

    await context.redis.hSet(`list:${listId}`, {
      encryptedData: input.encryptedData,
      adminToken: hashAdminToken(adminToken),
      preset: input.preset,
      createdAt: now,
      expiresAt,
      version: "1",
    } satisfies RedisListHash);
    await context.redis.expire(`list:${listId}`, ttl);

    return {
      list: {
        id: listId,
        encryptedData: input.encryptedData,
        preset: input.preset,
        createdAt: now,
        expiresAt,
        version: 1,
      } satisfies ListResponse,
      adminToken,
    };
  }),

  get: os.list.get.handler(async ({ context, input }) => {
    const list = await getValidList(context.redis, input.id);
    const items = await getListItems(context.redis, input.id);

    return {
      list: {
        id: input.id,
        encryptedData: list.encryptedData,
        preset: list.preset,
        createdAt: list.createdAt,
        expiresAt: list.expiresAt,
        version: parseInt(list.version, 10) || 1,
      } satisfies ListResponse,
      items,
    };
  }),

  addItem: os.list.addItem.handler(async ({ context, input }) => {
    const list = await getValidList(context.redis, input.listId);

    // Enforce item cap
    const itemCount = await context.redis.sCard(`list:${input.listId}:items`);
    if (itemCount >= MAX_ITEMS_PER_LIST) {
      throw new ORPCError("BAD_REQUEST", {
        message: "This list has reached the maximum number of items.",
      });
    }

    const itemId = input.itemId ?? generateItemId();
    const now = new Date().toISOString();
    const ttl = listTTL(list.expiresAt);

    const itemKey = `list:${input.listId}:item:${itemId}`;
    const itemsSetKey = `list:${input.listId}:items`;

    const existing = await context.redis.hGetAll(itemKey);
    if (existing.encryptedItem) {
      throw new ORPCError("CONFLICT", { message: "Item already exists" });
    }

    const multi = context.redis.multi();
    multi.hSet(itemKey, {
      encryptedItem: input.encryptedItem,
      completed: "false",
      version: "1",
      createdAt: now,
      updatedAt: now,
    } satisfies RedisItemHash);
    multi.expire(itemKey, ttl);
    multi.sAdd(itemsSetKey, itemId);
    multi.expire(itemsSetKey, ttl);
    await multi.exec();

    await publishListUpdate(context.redis, input.listId);

    return {
      id: itemId,
      encryptedItem: input.encryptedItem,
      completed: false,
      version: 1,
      createdAt: now,
      updatedAt: now,
    } satisfies ItemResponse;
  }),

  updateItem: os.list.updateItem.handler(async ({ context, input }) => {
    const list = await getValidList(context.redis, input.listId);

    const itemKey = `list:${input.listId}:item:${input.itemId}`;
    const item = (await context.redis.hGetAll(itemKey)) as unknown as RedisItemHash;

    if (!item || !item.encryptedItem) {
      throw new ORPCError("NOT_FOUND", { message: "Item not found" });
    }

    const currentVersion = parseInt(item.version, 10) || 1;
    if (input.expectedVersion !== undefined && input.expectedVersion !== currentVersion) {
      throw new ORPCError("CONFLICT", {
        message: "Item has been modified. Please refresh and try again.",
      });
    }

    const newVersion = currentVersion + 1;
    const now = new Date().toISOString();

    await context.redis.hSet(itemKey, {
      encryptedItem: input.encryptedItem,
      version: String(newVersion),
      updatedAt: now,
    });
    // If somebody removed the item just now, hSet made a key without a TTL
    await context.redis.expire(itemKey, listTTL(list.expiresAt));

    await publishListUpdate(context.redis, input.listId);

    return {
      id: input.itemId,
      encryptedItem: input.encryptedItem,
      completed: item.completed === "true",
      version: newVersion,
      createdAt: item.createdAt,
      updatedAt: now,
    } satisfies ItemResponse;
  }),

  toggleItem: os.list.toggleItem.handler(async ({ context, input }) => {
    const list = await getValidList(context.redis, input.listId);

    const itemKey = `list:${input.listId}:item:${input.itemId}`;
    const item = (await context.redis.hGetAll(itemKey)) as unknown as RedisItemHash;

    if (!item || !item.encryptedItem) {
      throw new ORPCError("NOT_FOUND", { message: "Item not found" });
    }

    const now = new Date().toISOString();
    await context.redis.hSet(itemKey, {
      completed: input.completed ? "true" : "false",
      updatedAt: now,
    });
    // If somebody removed the item just now, hSet made a key without a TTL
    await context.redis.expire(itemKey, listTTL(list.expiresAt));

    await publishListUpdate(context.redis, input.listId);

    return {
      id: input.itemId,
      encryptedItem: item.encryptedItem,
      completed: input.completed,
      version: parseInt(item.version, 10) || 1,
      createdAt: item.createdAt,
      updatedAt: now,
    } satisfies ItemResponse;
  }),

  removeItem: os.list.removeItem.handler(async ({ context, input }) => {
    await getValidList(context.redis, input.listId);

    const itemKey = `list:${input.listId}:item:${input.itemId}`;
    const item = (await context.redis.hGetAll(itemKey)) as unknown as RedisItemHash;

    if (!item || !item.encryptedItem) {
      throw new ORPCError("NOT_FOUND", { message: "Item not found" });
    }

    await context.redis.del(itemKey);
    await context.redis.sRem(`list:${input.listId}:items`, input.itemId);

    await publishListUpdate(context.redis, input.listId);

    return { message: "Item removed" };
  }),

  /** Remove the given items, except those that somebody has unchecked since. */
  clearCompleted: os.list.clearCompleted.handler(async ({ context, input }) => {
    await getValidList(context.redis, input.listId);

    const requested = new Set(input.itemIds);
    const items = await getListItems(context.redis, input.listId);
    const removedIds = items
      .filter((item) => item.completed && requested.has(item.id))
      .map((item) => item.id);

    if (removedIds.length > 0) {
      await context.redis.del(removedIds.map((id) => `list:${input.listId}:item:${id}`));
      await context.redis.sRem(`list:${input.listId}:items`, removedIds);
      await publishListUpdate(context.redis, input.listId);
    }

    return { removedIds };
  }),

  /** Undo of removeItem and clearCompleted. The client still holds the encrypted items. */
  restoreItems: os.list.restoreItems.handler(async ({ context, input }) => {
    const list = await getValidList(context.redis, input.listId);
    const itemsSetKey = `list:${input.listId}:items`;

    const present = new Set(await context.redis.sMembers(itemsSetKey));
    const missing = input.items.filter((item) => !present.has(item.id));
    if (present.size + missing.length > MAX_ITEMS_PER_LIST) {
      throw new ORPCError("BAD_REQUEST", {
        message: "This list has reached the maximum number of items.",
      });
    }

    const now = new Date().toISOString();
    const ttl = listTTL(list.expiresAt);
    const restored: ItemResponse[] = [];

    if (missing.length > 0) {
      const multi = context.redis.multi();
      for (const item of missing) {
        const itemKey = `list:${input.listId}:item:${item.id}`;
        const hash = {
          encryptedItem: item.encryptedItem,
          completed: item.completed ? "true" : "false",
          version: String(item.version),
          createdAt: item.createdAt,
          updatedAt: now,
        } satisfies RedisItemHash;
        multi.hSet(itemKey, hash);
        multi.expire(itemKey, ttl);
        multi.sAdd(itemsSetKey, item.id);
        restored.push(toItemResponse(item.id, hash));
      }
      multi.expire(itemsSetKey, ttl);
      await multi.exec();
      await publishListUpdate(context.redis, input.listId);
    }

    return { items: restored };
  }),

  /** A mutation, so that the token goes in the request body and not in the URL. */
  verifyAdmin: os.list.verifyAdmin.handler(async ({ context, input }) => {
    const list = await getValidList(context.redis, input.id);
    return { valid: verifyAdminToken(input.adminToken, list.adminToken) };
  }),

  updateList: os.list.updateList.handler(async ({ context, input }) => {
    const list = await getValidList(context.redis, input.id);

    if (!verifyAdminToken(input.adminToken, list.adminToken)) {
      throw new ORPCError("NOT_FOUND", { message: "List not found or invalid admin token" });
    }

    const currentVersion = parseInt(list.version, 10) || 1;
    const newVersion = currentVersion + 1;

    await context.redis.hSet(`list:${input.id}`, {
      encryptedData: input.encryptedData,
      version: String(newVersion),
    });

    await publishListUpdate(context.redis, input.id);

    return {
      id: input.id,
      encryptedData: input.encryptedData,
      preset: list.preset,
      createdAt: list.createdAt,
      expiresAt: list.expiresAt,
      version: newVersion,
    } satisfies ListResponse;
  }),

  delete: os.list.delete.handler(async ({ context, input }) => {
    const list = await getValidList(context.redis, input.id);

    if (!verifyAdminToken(input.adminToken, list.adminToken)) {
      throw new ORPCError("NOT_FOUND", { message: "List not found or invalid admin token" });
    }

    // Hard delete: remove list + all item keys
    const itemIds = await context.redis.sMembers(`list:${input.id}:items`);
    const keysToDelete = [
      `list:${input.id}`,
      `list:${input.id}:items`,
      ...itemIds.map((itemId) => `list:${input.id}:item:${itemId}`),
    ];

    await context.redis.del(keysToDelete);

    // Open pages fetch the list again and get NOT_FOUND
    await publishListUpdate(context.redis, input.id);

    return { message: "List deleted successfully" };
  }),

  // A deleted or expired list throws in `load`, and the client shows that.
  subscribe: os.list.subscribe.handler(({ context, input, signal }) =>
    followChannel({
      channel: `list:channel:${input.id}`,
      signal,
      load: () => fetchFullListState(context.redis, input.id),
    }),
  ),
});
