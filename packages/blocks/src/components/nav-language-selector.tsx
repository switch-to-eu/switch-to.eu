"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { type Locale, localeLabels, localeNames, routing } from "@switch-to-eu/i18n/routing";
import { cn } from "@switch-to-eu/ui/lib/utils";
import { useNavDropdown } from "../hooks/use-nav-dropdown";
import { LocaleLink } from "./locale-link";

interface NavLanguageSelectorProps {
  locale: Locale;
  className?: string;
}

const ID = "language";

export function NavLanguageSelector({ locale, className }: NavLanguageSelectorProps) {
  const t = useTranslations("chrome");
  const { openId, position, getGroupProps, getHoverProps, getTriggerProps, getPanelProps } =
    useNavDropdown();
  const isOpen = openId === ID;

  const otherLocales = routing.locales.filter((l) => l !== locale);

  return (
    <div {...getGroupProps()}>
      <button
        {...getHoverProps(ID)}
        {...getTriggerProps(ID)}
        aria-label={t("language", { name: localeLabels[locale] })}
        className={cn(
          "group flex cursor-pointer items-center gap-1 bg-transparent px-4 py-2 text-sm text-tool-primary uppercase tracking-wide hover:underline rounded-md focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-tool-primary [font-family:var(--font-hanken-grotesk-bold)] [font-weight:700]",
          className,
        )}
      >
        {localeNames[locale]}
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "h-3.5 w-3.5 transition-transform duration-200",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {isOpen && position && (
        <div
          {...getPanelProps(ID)}
          className="fixed z-40 rounded-b-xl border border-t-0 border-border bg-muted shadow-lg shadow-black/8"
          style={{ top: position.top, left: position.triggerLeft }}
        >
          <div className="flex w-[160px] flex-col gap-0.5 p-2">
            {otherLocales.map((otherLocale) => (
              <LocaleLink
                key={otherLocale}
                locale={otherLocale}
                aria-label={localeLabels[otherLocale]}
                className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-tool-primary hover:bg-white focus:bg-white focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-tool-primary"
              >
                {localeNames[otherLocale]}
              </LocaleLink>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
