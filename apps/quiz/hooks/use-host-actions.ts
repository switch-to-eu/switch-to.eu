"use client";

import { useState } from "react";
import { getErrorCode } from "@switch-to-eu/rpc/client";

export type HostError = "rateLimit" | "failed";

/** Run the actions of the host one at a time, and report what went wrong. */
export function useHostActions(version: number | undefined) {
  /** The version of the quiz when the action started. A new version ends the action. */
  const [busyVersion, setBusyVersion] = useState<number | null>(null);
  const [error, setError] = useState<HostError | null>(null);
  const [isDenied, setIsDenied] = useState(false);

  const run = async (
    action: () => Promise<unknown>,
    { changesQuiz = true } = {},
  ): Promise<boolean> => {
    if (changesQuiz) setBusyVersion(version ?? null);
    setError(null);
    try {
      await action();
      return true;
    } catch (cause) {
      setBusyVersion(null);
      const code = getErrorCode(cause);
      if (code === "FORBIDDEN") setIsDenied(true);
      else setError(code === "TOO_MANY_REQUESTS" ? "rateLimit" : "failed");
      return false;
    }
  };

  return {
    run,
    error,
    isDenied,
    deny: () => setIsDenied(true),
    isBusy: busyVersion !== null && busyVersion === version,
  };
}
