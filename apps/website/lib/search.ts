import { getAllCategories, getAllGuides, getAllServices } from "@/lib/content/loader";
import { getCategorySlug, getGuideSourceService, getGuideTargetService } from "@/lib/services";
import type { SearchResult } from "@/lib/types";
import type { routing } from "@switch-to-eu/i18n/routing";

const MAX_RESULTS = 20;

interface SearchOptions {
  query: string;
  locale: (typeof routing.locales)[number];
  region?: "eu" | "non-eu";
  types: ("service" | "guide" | "category")[];
}

/** Finds the text in the names and descriptions of the published content. */
export function search({ query, locale, region, types }: SearchOptions): SearchResult[] {
  const needle = query.toLowerCase();
  const matches = (...fields: (string | null | undefined)[]) =>
    fields.some((f) => f?.toLowerCase().includes(needle));
  const results: SearchResult[] = [];

  if (types.includes("service")) {
    results.push(
      ...getAllServices(locale)
        .filter((s) => matches(s.name, s.description))
        .filter((s) => !region || s.region === region)
        .slice(0, MAX_RESULTS)
        .map((service): SearchResult => ({
          id: service.id,
          type: "service",
          title: service.name,
          description: service.description,
          url: `/services/${service.region === "non-eu" ? "non-eu" : "eu"}/${service.slug}`,
          region: service.region,
          category: getCategorySlug(service.category),
          location: service.location,
          freeOption: service.freeOption ?? undefined,
        })),
    );
  }

  if (types.includes("guide")) {
    results.push(
      ...getAllGuides(locale)
        .filter((g) => matches(g.title, g.description))
        .slice(0, MAX_RESULTS)
        .map((guide): SearchResult => {
          const categorySlug = getCategorySlug(guide.category);
          return {
            id: guide.id,
            type: "guide",
            title: guide.title,
            description: guide.description,
            url: `/guides/${categorySlug || "uncategorized"}/${guide.slug}`,
            category: categorySlug,
            sourceService: getGuideSourceService(guide)?.name,
            targetService: getGuideTargetService(guide)?.name,
          };
        }),
    );
  }

  if (types.includes("category")) {
    results.push(
      ...getAllCategories(locale)
        .filter((c) => matches(c.title, c.description))
        .slice(0, MAX_RESULTS)
        .map((cat): SearchResult => ({
          id: cat.id,
          type: "category",
          title: cat.title,
          description: cat.description,
          url: `/services/${cat.slug}`,
        })),
    );
  }

  return results.slice(0, MAX_RESULTS);
}
