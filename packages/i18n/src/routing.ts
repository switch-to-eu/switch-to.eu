import { defineRouting } from "next-intl/routing";

export const locales = ["en", "nl", "pt"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale = "en" satisfies Locale;

export const localeNames: Record<Locale, string> = {
  en: "EN",
  nl: "NL",
  pt: "PT",
};

export const routing = defineRouting({
  locales: locales,
  defaultLocale: defaultLocale,
});
