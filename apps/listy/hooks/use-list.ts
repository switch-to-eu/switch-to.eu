"use client";

import { useMutation } from "@tanstack/react-query";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { getErrorCode, useLive } from "@switch-to-eu/rpc/client";
import { customAlphabet } from "nanoid";
import { orpc, rpc, type RouterOutputs } from "@/lib/rpc-client";
import { encryptData, decryptData } from "@switch-to-eu/db/crypto";
import { useFragment } from "@switch-to-eu/blocks/hooks/use-fragment";
import {
  applyChange,
  confirmItems,
  mergeSnapshot,
  removeItems as withoutItems,
  type DecryptedItem,
  type DecryptedList,
  type OpenChange,
  type SettingsUpdater,
} from "@/lib/list-state";
import { getListSettings } from "@/lib/categories";
import type { DecryptedListData, DecryptedItemData } from "@/lib/types";

export type { DecryptedItem, DecryptedList };

/** Why the list cannot be shown. ListView has the text for each one. */
export type ListProblem = "missingKey" | "gone" | "decrypt" | "network";

/** Somebody else has put their name on the item. */
export class ClaimTakenError extends Error {
  readonly claimedBy: string;

  constructor(claimedBy: string) {
    super("Item is already claimed");
    this.claimedBy = claimedBy;
  }
}

/** Somebody else has changed the text that the user was editing. */
export class EditConflictError extends Error {}

// The same alphabet and length as the server uses for item ids
const generateItemId = customAlphabet("ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789", 8);

const MAX_RESTORE_ITEMS = 100;
/** A normal reconnect takes about 3 seconds. Only a longer gap is worth a message. */
const OFFLINE_DELAY_MS = 6000;

async function decryptSnapshot(
  { list, items }: RouterOutputs["list"]["get"],
  encryptionKey: string,
): Promise<DecryptedList> {
  const data = await decryptData<DecryptedListData>(list.encryptedData, encryptionKey);
  const decryptedItems = await Promise.all(
    items.map(async (item): Promise<DecryptedItem | null> => {
      try {
        const itemData = await decryptData<DecryptedItemData>(item.encryptedItem, encryptionKey);
        return {
          ...item,
          text: itemData.text,
          claimedBy: itemData.claimedBy,
          category: itemData.category,
        };
      } catch {
        // Skip items that fail to decrypt
        return null;
      }
    }),
  );

  return {
    id: list.id,
    title: data.title,
    description: data.description,
    settings: data.settings,
    preset: list.preset,
    createdAt: list.createdAt,
    expiresAt: list.expiresAt,
    version: list.version,
    items: decryptedItems.filter((item) => item !== null),
  };
}

interface UseListOptions {
  listId: string;
  isAdmin: boolean;
}

export function useList({ listId, isAdmin }: UseListOptions) {
  const fragment = useFragment();
  const encryptionKey = fragment.params.key || "";
  const adminToken = isAdmin ? fragment.params.token || "" : "";

  // The state of the server. The ref holds the same value for code that runs
  // later than the render, such as a change that waits for an earlier one.
  const [serverList, setServerList] = useState<DecryptedList | null>(null);
  const serverListRef = useRef<DecryptedList | null>(null);
  const [openChanges, setOpenChanges] = useState<OpenChange[]>([]);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [adminCheck, setAdminCheck] = useState<{ token: string; valid: boolean } | null>(null);

  const updateServerList = useCallback(
    (update: (current: DecryptedList | null) => DecryptedList | null) => {
      serverListRef.current = update(serverListRef.current);
      setServerList(serverListRef.current);
    },
    [],
  );

  // --- Live state ---

  const {
    data: snapshot,
    error: subscriptionError,
    status,
    reset,
  } = useLive({
    key: listId,
    enabled: !!encryptionKey,
    open: (options) => rpc.list.subscribe({ id: listId }, options),
  });

  useEffect(() => {
    if (!snapshot || !encryptionKey) return;
    let isCurrent = true;

    decryptSnapshot(snapshot, encryptionKey).then(
      (decrypted) => {
        if (!isCurrent) return;
        updateServerList((current) => mergeSnapshot(current, decrypted));
        setFailedKey(null);
      },
      () => {
        if (isCurrent) setFailedKey(encryptionKey);
      },
    );

    return () => {
      isCurrent = false;
    };
  }, [snapshot, encryptionKey, updateServerList]);

  const hasConnectionError = !!subscriptionError && status === "connecting";
  useEffect(() => {
    if (!hasConnectionError) return;
    const timer = setTimeout(() => setIsOffline(true), OFFLINE_DELAY_MS);
    return () => {
      clearTimeout(timer);
      setIsOffline(false);
    };
  }, [hasConnectionError]);

  // --- Admin link ---

  const { mutateAsync: verifyAdmin } = useMutation(orpc.list.verifyAdmin.mutationOptions());

  useEffect(() => {
    if (!adminToken) return;
    let isCurrent = true;
    verifyAdmin({ id: listId, adminToken }).then(
      ({ valid }) => isCurrent && setAdminCheck({ token: adminToken, valid }),
      // The server checks the token again for each admin action
      () => isCurrent && setAdminCheck({ token: adminToken, valid: true }),
    );
    return () => {
      isCurrent = false;
    };
  }, [adminToken, listId, verifyAdmin]);

  const isCheckingAdmin = !!adminToken && adminCheck?.token !== adminToken;
  const canAdmin = !!adminToken && !isCheckingAdmin && adminCheck?.valid === true;

  // --- Changes ---

  const { mutateAsync: addItemMutation } = useMutation(orpc.list.addItem.mutationOptions());
  const { mutateAsync: toggleItemMutation } = useMutation(orpc.list.toggleItem.mutationOptions());
  const { mutateAsync: removeItemMutation } = useMutation(orpc.list.removeItem.mutationOptions());
  const { mutateAsync: clearCompletedMutation } = useMutation(
    orpc.list.clearCompleted.mutationOptions(),
  );
  const { mutateAsync: restoreItemsMutation } = useMutation(
    orpc.list.restoreItems.mutationOptions(),
  );
  const { mutateAsync: updateItemMutation } = useMutation(orpc.list.updateItem.mutationOptions());
  const { mutateAsync: updateListMutation } = useMutation(orpc.list.updateList.mutationOptions());
  const { mutateAsync: deleteListMutation } = useMutation(orpc.list.delete.mutationOptions());

  const queues = useRef(new Map<string, Promise<unknown>>());
  const removedItems = useRef(new Map<string, DecryptedItem>());

  /**
   * Show a change at once and send it. Changes with a shared key, such as an
   * item id, run one after the other, so that they reach the server in order.
   */
  const runChange = useCallback(
    async <T>(keys: string[], change: OpenChange, send: () => Promise<T>): Promise<T> => {
      setOpenChanges((changes) => [...changes, change]);
      const earlier = Promise.allSettled(
        keys.map((key) => queues.current.get(key) ?? Promise.resolve()),
      );
      const result = earlier.then(send);
      const settled = result.catch(() => undefined);
      for (const key of keys) queues.current.set(key, settled);
      try {
        return await result;
      } finally {
        setOpenChanges((changes) => changes.filter((c) => c !== change));
      }
    },
    [],
  );

  const findItem = useCallback(
    (itemId: string) => serverListRef.current?.items.find((item) => item.id === itemId),
    [],
  );

  const addItem = useCallback(
    async (text: string, category?: string) => {
      const itemId = generateItemId();
      const now = new Date().toISOString();
      const last = serverListRef.current?.items.at(-1)?.createdAt ?? "";
      const itemData: DecryptedItemData = { text, category };
      const item: DecryptedItem = {
        ...itemData,
        id: itemId,
        encryptedItem: "",
        completed: false,
        version: 1,
        // The clock of the user can be behind that of the server
        createdAt: now > last ? now : last,
        updatedAt: "",
      };

      await runChange([itemId, "add"], { type: "put", items: [item] }, async () => {
        const encryptedItem = await encryptData(itemData, encryptionKey);
        const added = await addItemMutation({ listId, itemId, encryptedItem });
        updateServerList((list) => list && confirmItems(list, [{ ...itemData, ...added }]));
      });
    },
    [encryptionKey, listId, addItemMutation, runChange, updateServerList],
  );

  const toggleItem = useCallback(
    (itemId: string, completed: boolean) =>
      runChange([itemId], { type: "patch", itemId, patch: { completed } }, async () => {
        const { updatedAt } = await toggleItemMutation({ listId, itemId, completed });
        updateServerList((list) => {
          const item = list?.items.find((i) => i.id === itemId);
          return list && item ? confirmItems(list, [{ ...item, completed, updatedAt }]) : list;
        });
      }),
    [listId, toggleItemMutation, runChange, updateServerList],
  );

  /**
   * Change the encrypted part of an item. `check` gets the item as the server
   * has it and throws when the change no longer makes sense.
   */
  const patchItem = useCallback(
    (itemId: string, patch: Partial<DecryptedItemData>, check?: (item: DecryptedItem) => void) => {
      const send = async (canRetry: boolean): Promise<void> => {
        const item = findItem(itemId);
        if (!item) return;
        check?.(item);
        const itemData: DecryptedItemData = {
          text: item.text,
          claimedBy: item.claimedBy,
          category: item.category,
          ...patch,
        };
        try {
          const encryptedItem = await encryptData(itemData, encryptionKey);
          const updated = await updateItemMutation({
            listId,
            itemId,
            encryptedItem,
            expectedVersion: item.version,
          });
          updateServerList((list) => list && confirmItems(list, [{ ...itemData, ...updated }]));
        } catch (error) {
          if (!canRetry || getErrorCode(error) !== "CONFLICT") throw error;
          // Somebody else was first. Look at their version before we try again.
          const latest = await rpc.list.get({ id: listId });
          const decrypted = await decryptSnapshot(latest, encryptionKey);
          updateServerList((list) => mergeSnapshot(list, decrypted));
          return send(false);
        }
      };
      return runChange([itemId], { type: "patch", itemId, patch }, () => send(true));
    },
    [encryptionKey, listId, findItem, runChange, updateItemMutation, updateServerList],
  );

  const claimItem = useCallback(
    (itemId: string, claimedBy: string) =>
      patchItem(itemId, { claimedBy }, (item) => {
        if (item.claimedBy && item.claimedBy !== claimedBy) {
          throw new ClaimTakenError(item.claimedBy);
        }
      }),
    [patchItem],
  );

  const unclaimItem = useCallback(
    (itemId: string, claimedBy: string) =>
      patchItem(itemId, { claimedBy: undefined }, (item) => {
        if (item.claimedBy && item.claimedBy !== claimedBy) {
          throw new ClaimTakenError(item.claimedBy);
        }
      }),
    [patchItem],
  );

  const editItemText = useCallback(
    (itemId: string, previousText: string, text: string) =>
      patchItem(itemId, { text }, (item) => {
        if (item.text !== previousText) throw new EditConflictError();
      }),
    [patchItem],
  );

  const moveItemToCategory = useCallback(
    (itemId: string, category: string) => patchItem(itemId, { category }),
    [patchItem],
  );

  const removeItem = useCallback(
    (itemId: string) =>
      runChange([itemId], { type: "remove", itemIds: [itemId] }, async () => {
        const item = findItem(itemId);
        if (item) removedItems.current.set(itemId, item);
        try {
          await removeItemMutation({ listId, itemId });
        } catch (error) {
          // Somebody else has removed it already
          if (getErrorCode(error) !== "NOT_FOUND") throw error;
        }
        updateServerList((list) => list && withoutItems(list, [itemId]));
      }),
    [listId, findItem, removeItemMutation, runChange, updateServerList],
  );

  const clearCompleted = useCallback(
    (itemIds: string[]) =>
      runChange(itemIds, { type: "remove", itemIds }, async () => {
        for (const itemId of itemIds) {
          const item = findItem(itemId);
          if (item) removedItems.current.set(itemId, item);
        }
        const { removedIds } = await clearCompletedMutation({ listId, itemIds });
        updateServerList((list) => list && withoutItems(list, removedIds));
      }),
    [listId, findItem, clearCompletedMutation, runChange, updateServerList],
  );

  /** Undo of removeItem and clearCompleted */
  const restoreItems = useCallback(
    (items: DecryptedItem[]) =>
      runChange(
        items.map((item) => item.id),
        { type: "put", items },
        async () => {
          const stored = items
            .map((item) => removedItems.current.get(item.id))
            .filter((item) => item !== undefined);
          for (let i = 0; i < stored.length; i += MAX_RESTORE_ITEMS) {
            const batch = stored.slice(i, i + MAX_RESTORE_ITEMS);
            const { items: restored } = await restoreItemsMutation({
              listId,
              items: batch.map(({ id, encryptedItem, completed, version, createdAt }) => ({
                id,
                encryptedItem,
                completed,
                version,
                createdAt,
              })),
            });
            const restoredById = new Map(restored.map((item) => [item.id, item]));
            updateServerList(
              (list) =>
                list &&
                confirmItems(
                  list,
                  batch
                    .filter((item) => restoredById.has(item.id))
                    .map((item) => ({ ...item, ...restoredById.get(item.id) })),
                ),
            );
          }
        },
      ),
    [listId, restoreItemsMutation, runChange, updateServerList],
  );

  const updateSettings = useCallback(
    (update: SettingsUpdater) =>
      runChange(["settings"], { type: "settings", update }, async () => {
        const current = serverListRef.current;
        if (!current) return;
        const settings = update(getListSettings(current.preset, current.settings));
        const listData: DecryptedListData = {
          title: current.title,
          description: current.description,
          settings,
        };
        const encryptedData = await encryptData(listData, encryptionKey);
        const { version } = await updateListMutation({ id: listId, adminToken, encryptedData });
        updateServerList((list) => list && { ...list, settings, version });
      }),
    [encryptionKey, adminToken, listId, runChange, updateListMutation, updateServerList],
  );

  const deleteList = useCallback(
    () => deleteListMutation({ id: listId, adminToken }),
    [listId, adminToken, deleteListMutation],
  );

  // --- Result ---

  const list = useMemo(
    () => serverList && openChanges.reduce(applyChange, serverList),
    [serverList, openChanges],
  );

  let problem: ListProblem | null = null;
  const errorCode = getErrorCode(subscriptionError);
  if (fragment.ready && !encryptionKey) problem = "missingKey";
  // The server has no list with this id, or its date has passed
  // BAD_REQUEST: expired. FORM_VALIDATION: an id that cannot exist.
  else if (
    status === "error" &&
    ["NOT_FOUND", "BAD_REQUEST", "FORM_VALIDATION"].includes(errorCode ?? "")
  )
    problem = "gone";
  else if (failedKey !== null && failedKey === encryptionKey) problem = "decrypt";
  else if (!list && (isOffline || status === "error")) problem = "network";

  return {
    list,
    problem,
    isLoading: !list || isCheckingAdmin,
    /** The list is on screen, but changes by others do not come in */
    isOffline: isOffline || status === "error",
    retry: reset,
    canAdmin,
    encryptionKey,
    adminToken,
    addItem,
    toggleItem,
    editItemText,
    removeItem,
    clearCompleted,
    restoreItems,
    claimItem,
    unclaimItem,
    moveItemToCategory,
    updateSettings,
    deleteList,
  };
}
