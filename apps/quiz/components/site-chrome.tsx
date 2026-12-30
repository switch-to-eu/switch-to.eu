"use client";

import { usePathname } from "@switch-to-eu/i18n/navigation";

interface SiteChromeProps {
  children: React.ReactNode;
  /** Shown instead on the pages of a quiz */
  onGame?: React.ReactNode;
}

/** Menus, footer and feedback. Left out on the pages of a quiz, where the game needs the room. */
export function SiteChrome({ children, onGame = null }: SiteChromeProps) {
  return usePathname().startsWith("/quiz/") ? onGame : children;
}
