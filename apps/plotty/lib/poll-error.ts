import type { LiveStatus } from "@switch-to-eu/rpc/client";

/**
 * - incompleteLink: the key is missing or wrong
 * - notFound: the poll is deleted, expired or never existed
 * - failed: something else, so trying again can help
 */
export type PollError = "incompleteLink" | "notFound" | "failed";

interface PollState {
  hasPoll: boolean;
  hasBadKey: boolean;
  status: LiveStatus;
  /** Error code from our server. Undefined when the connection broke. */
  errorCode?: string;
  /** No connection for longer than a normal reconnect takes */
  isOffline: boolean;
}

/**
 * The error that replaces the page. The live updates reconnect now and then,
 * and a poll that is on screen must stay there: it can hold unsaved answers.
 */
export function getPollError({
  hasPoll,
  hasBadKey,
  status,
  errorCode,
  isOffline,
}: PollState): PollError | null {
  if (
    status === "error" &&
    // FORM_VALIDATION: an id that cannot exist
    ["NOT_FOUND", "BAD_REQUEST", "FORM_VALIDATION"].includes(errorCode ?? "")
  ) {
    return "notFound";
  }
  if (hasBadKey) return "incompleteLink";
  if (!hasPoll && (isOffline || status === "error")) return "failed";
  return null;
}
