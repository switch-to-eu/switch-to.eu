"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";

/**
 * For an app with `<html>` in `app/layout.tsx`. That layout does not render
 * again when the language changes, so its `lang` would keep the old language.
 */
export function HtmlLang() {
  const locale = useLocale();

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return null;
}
