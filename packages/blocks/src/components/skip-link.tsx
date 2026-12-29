"use client";

import { type MouseEvent } from "react";
import { useTranslations } from "next-intl";

/** First element of a tool layout. The layout puts `id="main"` on the content. */
export function SkipLink() {
  const t = useTranslations("chrome");

  // Following the link would replace the hash, and the hash can hold the
  // encryption key: a reload or a copied address would then not work.
  const onClick = (event: MouseEvent) => {
    event.preventDefault();
    const main = document.getElementById("main");
    main?.focus({ preventScroll: true });
    main?.scrollIntoView();
  };

  return (
    <a
      href="#main"
      onClick={onClick}
      className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-60 focus:rounded-full focus:bg-tool-primary focus:px-5 focus:py-2.5 focus:font-semibold focus:text-tool-primary-foreground"
    >
      {t("skipToContent")}
    </a>
  );
}
