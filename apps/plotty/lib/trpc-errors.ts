import { TRPCClientError } from "@trpc/client";
import type { AppRouter } from "@/server/api/root";

export function getErrorCode(error: unknown): string | undefined {
  return error instanceof TRPCClientError
    ? (error as TRPCClientError<AppRouter>).data?.code
    : undefined;
}

export function isConflict(error: unknown): boolean {
  return getErrorCode(error) === "CONFLICT";
}
