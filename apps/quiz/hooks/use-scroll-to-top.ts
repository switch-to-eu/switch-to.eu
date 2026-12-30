"use client";

import { useEffect } from "react";

/** Show the top of the page when the game moves to another screen. */
export function useScrollToTop(screen: string) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen]);
}
