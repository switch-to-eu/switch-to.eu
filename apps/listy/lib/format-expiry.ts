/** Date and time at which a list is deleted, in the time zone of the reader. */
export function formatExpiry(expiresAt: string, locale: string, timeZone?: string): string {
  // "en" alone gives the American order of day and month
  const format = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale === "pt" ? "pt-PT" : locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
  return format
    .formatToParts(new Date(expiresAt))
    .map(({ type, value }) =>
      // Portuguese from before the 1990 agreement writes months with a capital
      locale === "pt" && type === "month" ? value.charAt(0).toUpperCase() + value.slice(1) : value,
    )
    .join("");
}
