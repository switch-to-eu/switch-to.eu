"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False until React runs in the browser. A form that is sent before that goes
 * to the server as it is, without encryption, so keep its button off until then.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
