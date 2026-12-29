import { getListSettings } from "@/lib/categories";
import type { DecryptedItemData, ListSettings } from "@/lib/types";

export interface DecryptedItem extends DecryptedItemData {
  id: string;
  /** As stored on the server. Undo sends it back. Empty until an add is confirmed. */
  encryptedItem: string;
  completed: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedList {
  id: string;
  title: string;
  description?: string;
  settings?: ListSettings;
  preset: string;
  createdAt: string;
  expiresAt: string;
  version: number;
  items: DecryptedItem[];
}

// eslint-disable-next-line no-unused-vars
export type SettingsUpdater = (settings: ListSettings) => ListSettings;

/**
 * A change that the user made and the server has not confirmed yet. The page
 * shows the state of the server with the open changes on top. A change that
 * fails is dropped, so the page falls back to what the server has now.
 */
export type OpenChange =
  | { type: "put"; items: DecryptedItem[] }
  | { type: "patch"; itemId: string; patch: Partial<DecryptedItemData & { completed: boolean }> }
  | { type: "remove"; itemIds: string[] }
  | { type: "settings"; update: SettingsUpdater };

export function applyChange(list: DecryptedList, change: OpenChange): DecryptedList {
  switch (change.type) {
    case "put":
      return putItems(list, change.items);
    case "patch":
      return {
        ...list,
        items: list.items.map((item) =>
          item.id === change.itemId ? { ...item, ...change.patch } : item,
        ),
      };
    case "remove":
      return removeItems(list, change.itemIds);
    case "settings":
      return {
        ...list,
        settings: change.update(getListSettings(list.preset, list.settings)),
      };
  }
}

/** Add items or replace those with the same id, in order of creation. */
export function putItems(list: DecryptedList, items: DecryptedItem[]): DecryptedList {
  const byId = new Map(list.items.map((item) => [item.id, item]));
  for (const item of items) byId.set(item.id, item);
  return {
    ...list,
    items: [...byId.values()].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    ),
  };
}

/**
 * Take over the items in the answer to a change. The answer can arrive after a
 * newer change by somebody else, so an item that is newer here stays.
 */
export function confirmItems(list: DecryptedList, items: DecryptedItem[]): DecryptedList {
  const known = new Map(list.items.map((item) => [item.id, item]));
  return putItems(
    list,
    items.filter((item) => (known.get(item.id)?.updatedAt ?? "") <= item.updatedAt),
  );
}

export function removeItems(list: DecryptedList, itemIds: string[]): DecryptedList {
  const removed = new Set(itemIds);
  return { ...list, items: list.items.filter((item) => !removed.has(item.id)) };
}

/**
 * Take over the state that the server sent. The answer to a change can arrive
 * before an older state, so an item that is newer here stays.
 */
export function mergeSnapshot(
  current: DecryptedList | null,
  snapshot: DecryptedList,
): DecryptedList {
  if (!current) return snapshot;
  const known = new Map(current.items.map((item) => [item.id, item]));
  return {
    ...snapshot,
    items: snapshot.items.map((item) => {
      const mine = known.get(item.id);
      return mine && mine.updatedAt > item.updatedAt ? mine : item;
    }),
  };
}
