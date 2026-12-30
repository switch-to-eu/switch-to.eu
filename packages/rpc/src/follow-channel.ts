import { ORPCError } from "@orpc/server";
import { getRedisSubscriber } from "@switch-to-eu/db/redis";
import { reportRpcError } from "@switch-to-eu/observability/kit/rpc-errors";

/** Many updates at once, for example 20 answers, cause only one read. */
const GATHER_MS = 150;

interface FollowOptions<T> {
  /** The Redis channel that gets a message after each change. */
  channel: string;
  signal: AbortSignal | undefined;
  /** Reads the full state. An `ORPCError`, for example NOT_FOUND, ends the stream. */
  load: () => Promise<T>;
  /** True for a state after which nothing can change. The stream then ends. */
  isLast?: (state: T) => boolean;
}

/** Yields the state now, and again after each message on the channel. */
export async function* followChannel<T>({
  channel,
  signal,
  load,
  isLast,
}: FollowOptions<T>): AsyncGenerator<T, void, void> {
  let hasNews: boolean;
  let wake: (() => void) | null = null;
  const notify = () => {
    hasNews = true;
    wake?.();
  };

  try {
    const subscriber = await getRedisSubscriber();
    // Subscribe before the first read, so that a change in between is not lost.
    await subscriber.subscribe(channel, notify);
    signal?.addEventListener("abort", notify);
    try {
      while (!signal?.aborted) {
        hasNews = false;
        const state = await load();
        yield state;
        if (isLast?.(state)) return;

        // `notify` can run while the client reads the state.
        if (!hasNews && !signal?.aborted) {
          await new Promise<void>((resolve) => {
            wake = resolve;
          });
          wake = null;
        }
        await new Promise((resolve) => setTimeout(resolve, GATHER_MS));
      }
    } finally {
      signal?.removeEventListener("abort", notify);
      await subscriber.unsubscribe(channel, notify);
    }
  } catch (error) {
    // The error boundary of the route does not see an error inside a stream.
    if (!(error instanceof ORPCError)) reportRpcError(error, "live");
    throw error;
  }
}
