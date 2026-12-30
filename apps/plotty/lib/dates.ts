import { format, parseISO } from "date-fns";

/** A poll stores calendar dates without a time zone: "2027-01-12". */
export function toDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

/** Midnight in the viewer's own zone. `new Date(key)` is UTC midnight, one day early west of UTC. */
export function parseDateKey(key: string): Date {
  return parseISO(key);
}

// "en" alone gives the American order, and our readers are in Europe.
const dateLocales: Record<string, string> = { en: "en-GB", pt: "pt-PT" };

export function formatDate(
  date: Date | string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(dateLocales[locale] ?? locale, options)
    .formatToParts(typeof date === "string" ? parseDateKey(date) : date)
    .map(({ type, value }) =>
      // Portuguese from before the 1990 agreement writes months with a capital
      locale === "pt" && type === "month"
        ? value.charAt(0).toUpperCase() + value.slice(1)
        : value,
    )
    .join("");
}

export function formatLongDate(date: Date | string, locale: string): string {
  return formatDate(date, locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
