"use client";

import { useState, useEffect } from "react";
import { parseFragment, type FragmentParams } from "../lib/fragment";

export interface FragmentState {
  /** Whether the hash fragment has been parsed (false during SSR / before hydration) */
  ready: boolean;
  /** Parsed key/value pairs from the URL hash fragment */
  params: FragmentParams;
}

/** The parsed URL hash fragment. Follows changes, so a corrected link works without a reload.
 *  The hash fragment never leaves the browser, making it safe for E2E encryption keys. */
export function useFragment(): FragmentState {
  const [state, setState] = useState<FragmentState>({
    ready: false,
    params: {},
  });

  useEffect(() => {
    const read = () =>
      setState({ ready: true, params: parseFragment(window.location.hash) });

    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  return state;
}
