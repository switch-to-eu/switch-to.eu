import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { ORPCError, type AsyncIteratorClass } from "@orpc/client";

export interface LiveOptions<T> {
  /** Opens the stream. Give the signal to the call. */
  open: (options: { signal: AbortSignal }) => Promise<AsyncIteratorClass<T, unknown, void>>;
  /** Names the input. A new key opens a new stream. */
  key: string;
  enabled: boolean;
  /** True for the last message. The stream then stays closed. */
  isLast?: (data: T) => boolean;
  onData?: (data: T) => void;
  onError?: (error: unknown) => void;
}

/**
 * - `connecting`: no connection. With `error`, the last try failed.
 * - `open`: the stream gave data.
 * - `error`: the server refused, for example NOT_FOUND. It does not try again.
 * - `closed`: not enabled, or the last message arrived.
 */
export type LiveStatus = "connecting" | "open" | "error" | "closed";

interface LiveState<T> {
  status: LiveStatus;
  data: T | undefined;
  error: unknown;
}

const MAX_DELAY_MS = 5000;

/**
 * The server sends the first message at once. On a dead connection, the browser
 * can wait minutes for it.
 */
const FIRST_MESSAGE_MS = 10_000;

/** A little random, so that all people in a quiz do not connect again at the same moment. */
function getDelay(failures: number): number {
  const base = failures === 0 ? 0 : 1000 * 2 ** (failures - 1);
  return Math.min(base, MAX_DELAY_MS) + Math.random() * 1000;
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

/** A 4xx is an answer of the server. Any other error can be the connection. */
function isRefusal(error: unknown): boolean {
  return error instanceof ORPCError && error.status >= 400 && error.status < 500;
}

/**
 * Follows a stream of the server and connects again when it breaks. The host
 * also ends each stream after some minutes, so an end without the last message
 * is not an end.
 */
export function useLive<T>({
  open,
  key,
  enabled,
  isLast,
  onData,
  onError,
}: LiveOptions<T>): LiveState<T> & { reset: () => void } {
  const [attempt, setAttempt] = useState(0);
  const id = `${key}:${attempt}`;
  const [state, setState] = useState<LiveState<T> & { id: string; key: string }>({
    id,
    key,
    status: "connecting",
    data: undefined,
    error: null,
  });

  const openStream = useEffectEvent(open);
  const isLastMessage = useEffectEvent((data: T) => isLast?.(data) ?? false);
  const handleData = useEffectEvent((data: T) => onData?.(data));
  const handleError = useEffectEvent((error: unknown) => onError?.(error));

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    const update = (change: Partial<LiveState<T>>) => {
      if (signal.aborted) return;
      setState((current) => ({
        status: "connecting",
        error: null,
        // Keep the data of this input when the stream opens again.
        data: current.key === key ? current.data : undefined,
        ...change,
        id,
        key,
      }));
    };

    const follow = async () => {
      let failures = 0;
      while (!signal.aborted) {
        const connection = new AbortController();
        const stop = () => {
          connection.abort();
        };
        signal.addEventListener("abort", stop, { once: true });
        const timer = setTimeout(stop, FIRST_MESSAGE_MS);
        try {
          for await (const data of await openStream({ signal: connection.signal })) {
            clearTimeout(timer);
            if (signal.aborted) return;
            failures = 0;
            const last = isLastMessage(data);
            update({ status: last ? "closed" : "open", data });
            handleData(data);
            if (last) return;
          }
          update({});
        } catch (error) {
          if (signal.aborted) return;
          if (isRefusal(error)) {
            update({ status: "error", error });
            handleError(error);
            return;
          }
          failures += 1;
          update({ error });
        } finally {
          clearTimeout(timer);
          signal.removeEventListener("abort", stop);
        }
        await wait(getDelay(failures), signal);
      }
    };

    void follow();
    return () => {
      controller.abort();
    };
  }, [enabled, id, key]);

  const reset = useCallback(() => {
    setAttempt((current) => current + 1);
  }, []);

  if (!enabled) {
    const data = state.key === key ? state.data : undefined;
    return { status: "closed", data, error: null, reset };
  }
  // The effect has not started yet for a new key or after a reset.
  if (state.id !== id) {
    const data = state.key === key ? state.data : undefined;
    return { status: "connecting", data, error: null, reset };
  }
  const { status, data, error } = state;
  return { status, data, error, reset };
}
