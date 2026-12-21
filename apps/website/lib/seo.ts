import type { Metadata, ResolvingMetadata } from "next";
import { generateLanguageAlternates } from "@switch-to-eu/i18n/utils";
import type { Locale } from "@switch-to-eu/i18n/routing";

/**
 * Open Graph values a page keeps from its parents. Next.js replaces the whole
 * `openGraph` object when a page sets one, so a page that sets its own title
 * must copy these or it loses `og:site_name`, `og:locale` and the parent image.
 */
export async function inheritedOpenGraph(
  parent: ResolvingMetadata,
  url: string,
) {
  const { siteName, locale, images } = (await parent).openGraph ?? {};
  return {
    url,
    siteName: siteName ?? undefined,
    locale,
    images,
  };
}

/**
 * `noindex` for a page that shows the English text because its translation is
 * not published. Search engines must not list it as a page in that language.
 */
export function untranslatedRobots(
  locale: string,
  locales: Locale[] | undefined,
): Pick<Metadata, "robots"> {
  if (!locales || locales.includes(locale as Locale)) return {};
  return { robots: { index: false, follow: true } };
}

/** Title, description, canonical, hreflang and Open Graph tags for one page. */
export async function pageMetadata({
  parent,
  path,
  locale,
  title,
  description,
  locales,
}: {
  parent: ResolvingMetadata;
  /** Path after the locale, with no leading slash. Empty for the home page. */
  path: string;
  locale: string;
  title: string;
  description: string;
  /** `locales` of the document on the page. Leave out for a page without one. */
  locales?: Locale[];
}): Promise<Metadata> {
  const alternates = generateLanguageAlternates(path, locale as Locale, locales);

  return {
    title,
    description,
    alternates,
    ...untranslatedRobots(locale, locales),
    openGraph: {
      ...(await inheritedOpenGraph(parent, alternates.canonical)),
      type: "website",
      title,
      description,
    },
  };
}
