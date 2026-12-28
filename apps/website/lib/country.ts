/**
 * `pt` alone means Brazil to Intl ("€ 3,99", "Estônia"). The site uses
 * European Portuguese.
 */
const INTL_LOCALE: Record<string, string> = { pt: "pt-PT" };

/** The locale to give to Intl for a site locale. */
export function intlLocale(locale: string): string {
  return INTL_LOCALE[locale] ?? locale;
}

/**
 * The name of a country in a site language, from its ISO 3166-1 alpha-2 code
 * in data.yml: `CH` is "Switzerland", "Zwitserland" or "Suíça".
 */
export function countryName(code: unknown, locale: string): string {
  const name =
    typeof code === "string" && /^[A-Z]{2}$/.test(code)
      ? new Intl.DisplayNames([intlLocale(locale)], { type: "region", fallback: "none" }).of(code)
      : undefined;
  if (!name) throw new Error(`"${String(code)}" is not an ISO country code (quote 'NO' in YAML)`);
  return name;
}
