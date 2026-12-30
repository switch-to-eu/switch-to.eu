"use client";

import { useEffect } from "react";

/**
 * Ask before the visitor leaves the page. A language link does not count,
 * because the page keeps its state in memory for that.
 */
export function useLeaveWarning(active: boolean, message: string) {
  useEffect(() => {
    if (!active) return;
    let confirmed = false;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!confirmed) event.preventDefault();
    };

    // Links inside the app do not fire beforeunload.
    const onClick = (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || link.target === "_blank" || link.hreflang) return;
      if (link.getAttribute("href")?.startsWith("#")) return;

      if (window.confirm(message)) {
        confirmed = true;
      } else {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [active, message]);
}
