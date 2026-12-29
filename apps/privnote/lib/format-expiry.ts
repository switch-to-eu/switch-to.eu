// "en" alone gives the American order of day and month, "pt" the Brazilian formats.
const DATE_LOCALES: Record<string, string> = { en: "en-GB", pt: "pt-PT" };

/** The end date of a note, in the time zone of the visitor unless `timeZone` is set. */
export function formatExpiry(
  date: string,
  locale: string,
  timeZone?: string,
): string {
  return new Intl.DateTimeFormat(DATE_LOCALES[locale] ?? locale, {
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  })
    .formatToParts(new Date(date))
    .map(({ type, value }) =>
      // Portuguese from before the 1990 agreement writes months with a capital
      locale === "pt" && type === "month"
        ? value.charAt(0).toUpperCase() + value.slice(1)
        : value,
    )
    .join("");
}
