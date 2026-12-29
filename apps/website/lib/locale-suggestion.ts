/** Language of a BCP 47 tag, such as "pt" for "pt-BR". Null for a bad tag. */
function languageOf(tag: string): string | null {
  try {
    return new Intl.Locale(tag).language;
  } catch {
    return null;
  }
}

/** The site locale for one browser tag: first the same tag, then the same language. */
function matchLocale<L extends string>(
  tag: string,
  locales: readonly L[],
): L | undefined {
  const language = languageOf(tag);
  return (
    locales.find((locale) => locale.toLowerCase() === tag.toLowerCase()) ??
    (language
      ? locales.find((locale) => languageOf(locale) === language)
      : undefined)
  );
}

/**
 * The locale to suggest to this visitor, or null.
 *
 * The browser lists its languages in order of preference. The search stops at
 * the language of the page: the visitor reads it, and prefers it to the rest.
 */
export function suggestLocale<L extends string>({
  browserLanguages,
  current,
  locales,
  available,
}: {
  browserLanguages: readonly string[];
  current: L;
  locales: readonly L[];
  /** The locales in which the page exists. */
  available: readonly L[];
}): L | null {
  for (const tag of browserLanguages) {
    const match = matchLocale(tag, locales);
    if (match === current) return null;
    if (match && available.includes(match)) return match;
  }
  return null;
}
