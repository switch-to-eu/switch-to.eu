import { getErrorCode } from "@switch-to-eu/rpc/client";

export function isConflict(error: unknown): boolean {
  return getErrorCode(error) === "CONFLICT";
}
