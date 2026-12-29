"use client";

import { useState, useSyncExternalStore, type MouseEvent } from "react";
import { X } from "lucide-react";
import { useLocale } from "next-intl";
import { getPathname, usePathname } from "@switch-to-eu/i18n/navigation";
import { routing, type Locale } from "@switch-to-eu/i18n/routing";
import { suggestLocale } from "@/lib/locale-suggestion";

export const DISMISS_KEY = "switch-to-eu:language-banner-dismissed";

export interface LanguageBannerText {
  label: string;
  message: string;
  action: string;
  close: string;
}

function wasDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) !== null;
  } catch {
    // The browser blocks storage. The banner then stays closed for this visit only.
    return false;
  }
}

/**
 * Tells if the page has an hreflang tag for this locale. Pages write these tags
 * only for the locales in which they are published. The path must be the same,
 * because the tags of the last page can stay for a moment after a navigation.
 */
function hasAlternate(locale: Locale, path: string) {
  const links = document.head.querySelectorAll<HTMLLinkElement>(
    'link[rel="alternate"][hreflang]',
  );
  return Array.from(links).some(
    (link) =>
      link.hreflang === locale && new URL(link.href).pathname === path,
  );
}

function subscribe(onChange: () => void) {
  // Next.js changes the hreflang tags after a client-side navigation.
  const observer = new MutationObserver(onChange);
  observer.observe(document.head, { childList: true });
  window.addEventListener("languagechange", onChange);
  return () => {
    observer.disconnect();
    window.removeEventListener("languagechange", onChange);
  };
}

const FOCUS =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green";

/** Offers the page in the language of the browser. Renders nothing on the server. */
export function LanguageSwitchBanner({
  texts,
}: {
  texts: Record<Locale, LanguageBannerText>;
}) {
  const current = useLocale();
  const pathname = usePathname();
  const [closed, setClosed] = useState(false);

  const pathIn = (locale: Locale) => getPathname({ href: pathname, locale });

  const suggested = useSyncExternalStore(
    subscribe,
    () =>
      wasDismissed()
        ? null
        : suggestLocale({
            browserLanguages: navigator.languages,
            current,
            locales: routing.locales,
            available: routing.locales.filter((locale) =>
              hasAlternate(locale, pathIn(locale)),
            ),
          }),
    () => null,
  );

  if (closed || !suggested) return null;

  const text = texts[suggested];
  const path = pathIn(suggested);

  // The query and the hash can change without a render, so read them on use.
  const keepQueryAndHash = (event: MouseEvent<HTMLAnchorElement>) => {
    event.currentTarget.href = `${path}${location.search}${location.hash}`;
  };

  const close = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // The browser blocks storage.
    }
    setClosed(true);
    // The focused button goes away. Put the focus on the content.
    document.getElementById("main-content")?.focus({ preventScroll: true });
  };

  // `order-last` and `sticky` put the bar under the footer and on the bottom edge
  // of the screen. It adds its height at the end of the page, so nothing moves.
  return (
    <section
      id="language-banner"
      lang={suggested}
      aria-label={text.label}
      className="sticky bottom-0 z-45 order-last border-t border-black/10 bg-white text-[#1a1a1a] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-300 print:hidden"
    >
      <div className="container mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 pt-3 pb-4 sm:justify-center md:px-6 lg:px-8">
        <p className="w-full text-base sm:w-auto">{text.message}</p>
        {/* A normal link: the full load also changes the language of the document. */}
        <a
          href={path}
          hrefLang={suggested}
          onPointerDown={keepQueryAndHash}
          onClick={keepQueryAndHash}
          className={`inline-flex min-h-11 items-center rounded-full bg-brand-green px-6 text-sm font-semibold text-white no-underline transition-opacity hover:opacity-90 ${FOCUS}`}
        >
          {text.action}
        </a>
        <button
          type="button"
          onClick={close}
          aria-label={text.close}
          className={`inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-brand-green transition-colors hover:bg-brand-green/10 ${FOCUS}`}
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
