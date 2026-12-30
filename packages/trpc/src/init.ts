import { initTRPC } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { readEnv } from "@switch-to-eu/env";
import { trpcEnv } from "./env";

/**
 * Creates a tRPC instance with consistent configuration across all apps.
 * Includes SuperJSON transformer, Zod error formatting, and SSE support.
 *
 * @param createTRPCContext - Your app's context creator function
 * @returns Configured tRPC instance with standardized settings
 */
export function createTRPCInit<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each app has a context function with its own parameters.
  TCreateTRPCContext extends (...args: any[]) => any,
>(_createTRPCContext: TCreateTRPCContext) {
  const isDev = readEnv(trpcEnv).NODE_ENV === "development";
  return initTRPC.context<TCreateTRPCContext>().create({
    transformer: superjson,
    isDev,
    errorFormatter({ shape, error }) {
      return {
        ...shape,
        data: {
          ...shape.data,
          zodError:
            isDev &&
            error.cause instanceof ZodError
              ? error.cause.flatten()
              : null,
        },
      };
    },
    sse: {
      ping: {
        enabled: true,
        intervalMs: 2_000,
      },
      client: {
        reconnectAfterInactivityMs: 5_000,
      },
    },
  });
}
