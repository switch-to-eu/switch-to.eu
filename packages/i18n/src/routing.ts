import { defineRouting } from "next-intl/routing";

export const locales = ["en", "nl", "pt"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale = "en" satisfies Locale;

export const localeNames: Record<Locale, string> = {
  en: "EN",
  nl: "NL",
  pt: "PT",
};

/** Accessible names. They start with the visible code, so speech input can use it. */
export const localeLabels: Record<Locale, string> = {
  en: "EN, English",
  nl: "NL, Nederlands",
  pt: "PT, Português",
};

export const routing = defineRouting({
  locales: locales,
  defaultLocale: defaultLocale,
});
