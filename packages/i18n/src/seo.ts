import type { Metadata, MetadataRoute, ResolvingMetadata } from "next";
import { readEnv } from "@switch-to-eu/env";
import { i18nEnv } from "./env";
import { defaultLocale, routing, type Locale } from "./routing";
import { generateLanguageAlternates } from "./utils";

interface PageText {
  /** Full title, with the " | switch-to.eu" suffix */
  title?: string;
  description?: string;
}

/**
 * Canonical, hreflang and `og:url` for one page of a tool app. `og:url` stays
 * out of the layout because child pages inherit it. Next.js replaces the whole
 * `openGraph` object when a page sets one, so this copies the layout's values.
 *
 * `path` has no leading slash and is empty for the home page. `text` gives the
 * page its own title and description. Without it, the page has those of the app.
 */
export async function createPageMetadata(
  parent: ResolvingMetadata,
  path: string,
  locale: Locale,
  { title, description }: PageText = {},
): Promise<Metadata> {
  const alternates = generateLanguageAlternates(path, locale);
  const og = (await parent).openGraph;

  return {
    ...(title && { title }),
    ...(description && { description }),
    alternates,
    openGraph: {
      type: "website",
      url: alternates.canonical,
      siteName: og?.siteName ?? undefined,
      title: title ?? og?.title,
      description: description ?? og?.description ?? undefined,
      locale: og?.locale,
      images: og?.images,
    },
  };
}

/**
 * Metadata for a page behind a private link (a poll, list, note or quiz). It
 * stays out of search and has no canonical. Chat apps show the title in a link
 * preview, so keep the text generic: never use content of the page.
 */
export async function createPrivatePageMetadata(
  parent: ResolvingMetadata,
  { title, description }: Required<PageText>,
): Promise<Metadata> {
  const og = (await parent).openGraph;

  return {
    title,
    description,
    robots: { index: false, follow: false },
    alternates: { canonical: null },
    openGraph: {
      type: "website",
      siteName: og?.siteName ?? undefined,
      title,
      description,
      locale: og?.locale,
      images: og?.images,
    },
  };
}

/**
 * robots.txt for a tool app. Preview and development deployments stay out of
 * search. `disallow` lists the paths that hold private links.
 */
export function createRobots(
  baseUrl: string,
  disallow: string[] = [],
): MetadataRoute.Robots {
  const env = readEnv(i18nEnv).VERCEL_ENV;
  if (env === "preview" || env === "development") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", ...disallow] },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

/** sitemap.xml for a tool app: each public path in each locale, with hreflang. */
export function createSitemap(
  baseUrl: string,
  paths: string[],
): MetadataRoute.Sitemap {
  return paths.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: `${baseUrl}/${locale}${path}`,
      alternates: {
        languages: {
          ...Object.fromEntries(
            routing.locales.map((l) => [l, `${baseUrl}/${l}${path}`]),
          ),
          "x-default": `${baseUrl}/${defaultLocale}${path}`,
        },
      },
    })),
  );
}
