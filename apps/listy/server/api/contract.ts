import { accessOc, eventIterator, publicAccess, type } from "@switch-to-eu/rpc/contract";
import { z } from "zod";

import { LIST_PRESETS } from "@/lib/schemas";
import type { ItemResponse, ListResponse, ListWithItemsResponse } from "@/lib/types";

const MAX_ENCRYPTED_DATA_SIZE = 65_536; // 64 KB
const MAX_ENCRYPTED_ITEM_SIZE = 16_384; // 16 KB
export const MAX_ITEMS_PER_LIST = 500;
/** Keeps one request under the body limit of the host. */
const MAX_RESTORE_ITEMS = 100;

const listIdSchema = z
  .string()
  .length(10, "List ID must be 10 characters")
  .regex(/^[A-Za-z0-9]+$/, "Invalid list ID format");

const itemIdSchema = z
  .string()
  .length(8, "Item ID must be 8 characters")
  .regex(/^[A-Za-z0-9]+$/, "Invalid item ID format");

const createListInput = z.object({
  encryptedData: z.string().min(1).max(MAX_ENCRYPTED_DATA_SIZE),
  preset: z.enum(LIST_PRESETS),
  expirationDays: z.number().min(1).max(365).optional(),
});

const getListInput = z.object({
  id: listIdSchema,
});

const addItemInput = z.object({
  listId: listIdSchema,
  encryptedItem: z.string().min(1).max(MAX_ENCRYPTED_ITEM_SIZE),
  /** Chosen by the client, so an item keeps one id from the first render. */
  itemId: itemIdSchema.optional(),
});

const updateItemInput = z.object({
  listId: listIdSchema,
  itemId: itemIdSchema,
  encryptedItem: z.string().min(1).max(MAX_ENCRYPTED_ITEM_SIZE),
  expectedVersion: z.number().int().optional(),
});

const toggleItemInput = z.object({
  listId: listIdSchema,
  itemId: itemIdSchema,
  completed: z.boolean(),
});

const removeItemInput = z.object({
  listId: listIdSchema,
  itemId: itemIdSchema,
});

const clearCompletedInput = z.object({
  listId: listIdSchema,
  itemIds: z.array(itemIdSchema).min(1).max(MAX_ITEMS_PER_LIST),
});

const restoreItemsInput = z.object({
  listId: listIdSchema,
  items: z
    .array(
      z.object({
        id: itemIdSchema,
        encryptedItem: z.string().min(1).max(MAX_ENCRYPTED_ITEM_SIZE),
        completed: z.boolean(),
        version: z.number().int().positive(),
        createdAt: z.iso.datetime(),
      }),
    )
    .min(1)
    .max(MAX_RESTORE_ITEMS),
});

const verifyAdminInput = z.object({
  id: listIdSchema,
  adminToken: z.string().min(1).max(500),
});

const updateListInput = z.object({
  id: listIdSchema,
  adminToken: z.string().min(1),
  encryptedData: z.string().min(1).max(MAX_ENCRYPTED_DATA_SIZE),
});

const deleteListInput = z.object({
  id: listIdSchema,
  adminToken: z.string().min(1),
});

export const contract = {
  list: {
    create: accessOc
      .meta(publicAccess.write("Anyone can make a list.", "create"))
      .input(createListInput)
      .output(type<{ list: ListResponse; adminToken: string }>()),

    get: accessOc
      .meta(publicAccess.read("Anyone with the link can read a list.", "read"))
      .input(getListInput)
      .output(type<ListWithItemsResponse>()),

    addItem: accessOc
      .meta(publicAccess.write("Anyone with the link can change the items of a list.", "change"))
      .input(addItemInput)
      .output(type<ItemResponse>()),

    updateItem: accessOc
      .meta(publicAccess.write("Anyone with the link can change the items of a list.", "change"))
      .input(updateItemInput)
      .output(type<ItemResponse>()),

    toggleItem: accessOc
      .meta(publicAccess.write("Anyone with the link can change the items of a list.", "change"))
      .input(toggleItemInput)
      .output(type<ItemResponse>()),

    removeItem: accessOc
      .meta(publicAccess.write("Anyone with the link can change the items of a list.", "change"))
      .input(removeItemInput)
      .output(type<{ message: string }>()),

    clearCompleted: accessOc
      .meta(publicAccess.write("Anyone with the link can change the items of a list.", "change"))
      .input(clearCompletedInput)
      .output(type<{ removedIds: string[] }>()),

    restoreItems: accessOc
      .meta(publicAccess.write("Anyone with the link can change the items of a list.", "change"))
      .input(restoreItemsInput)
      .output(type<{ items: ItemResponse[] }>()),

    verifyAdmin: accessOc
      .meta(publicAccess.read("The handler checks the admin token.", "change"))
      .input(verifyAdminInput)
      .output(type<{ valid: boolean }>()),

    updateList: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "change"))
      .input(updateListInput)
      .output(type<ListResponse>()),

    delete: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "change"))
      .input(deleteListInput)
      .output(type<{ message: string }>()),

    subscribe: accessOc
      .meta(publicAccess.read("Anyone with the link can read a list.", "read"))
      .input(getListInput)
      .output(eventIterator(type<ListWithItemsResponse>())),
  },
};
