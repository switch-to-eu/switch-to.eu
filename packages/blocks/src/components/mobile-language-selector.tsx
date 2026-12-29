"use client";

import { type Locale, localeLabels, localeNames, routing } from "@switch-to-eu/i18n/routing";
import { LocaleLink } from "./locale-link";

interface MobileLanguageSelectorProps {
  locale: Locale;
}

export function MobileLanguageSelector({ locale }: MobileLanguageSelectorProps) {
  const otherLocales = routing.locales.filter((l) => l !== locale);

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-bold uppercase opacity-40">
        {localeNames[locale]}
      </span>
      {otherLocales.map((otherLocale) => (
        <LocaleLink
          key={otherLocale}
          locale={otherLocale}
          aria-label={localeLabels[otherLocale]}
          className="rounded-md bg-current/10 px-3 py-1.5 text-sm font-semibold hover:bg-current/20 transition-colors"
        >
          {localeNames[otherLocale]}
        </LocaleLink>
      ))}
    </div>
  );
}
