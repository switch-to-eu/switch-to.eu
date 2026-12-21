import { findLandingPage, getAllLandingPages } from "@/lib/content/loader";
import { RichText } from "@/components/rich-text";
import { notFound } from "next/navigation";
import { routing } from "@switch-to-eu/i18n/routing";

export function generateStaticParams() {
  const docs = getAllLandingPages("en");
  const locales = routing.locales;
  return locales.flatMap((locale) =>
    docs.map((p) => ({ locale, slug: p.slug }))
  );
}
import type { Metadata, ResolvingMetadata } from "next";
import { inheritedOpenGraph, untranslatedRobots } from "@/lib/seo";
import { Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { generateLanguageAlternates } from "@switch-to-eu/i18n/utils";
import { RecommendedAlternative } from "@/components/ui/RecommendedAlternative";
import { Container } from "@switch-to-eu/blocks/components/container";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";
import { NewsletterCta } from "@/components/NewsletterCta";
import { Banner } from "@switch-to-eu/blocks/components/banner";
import { SectionHeading } from "@switch-to-eu/blocks/components/section-heading";
import { Link } from "@switch-to-eu/i18n/navigation";
import { getCategorySlug } from "@/lib/services";

export async function generateMetadata(
  {
    params,
  }: {
    params: Promise<{ slug: string; locale: string }>;
  },
  parent: ResolvingMetadata
): Promise<Metadata> {
  const { slug, locale } = await params;
  setRequestLocale(locale as Locale);

  const page = findLandingPage(slug, locale);

  if (!page) {
    return { title: "Not Found" };
  }

  const alternates = generateLanguageAlternates(`pages/${slug}`, locale as Locale, page.locales);

  return {
    title: page.metaTitle || `${page.ogTitle || page.title} | switch-to.eu`,
    description:
      page.metaDescription || page.ogDescription || page.description,
    keywords: page.keywords,
    alternates,
    ...untranslatedRobots(locale, page.locales),
    openGraph: {
      ...(await inheritedOpenGraph(parent, alternates.canonical)),
      title: page.ogTitle || page.title,
      description: page.ogDescription || page.description,
      type: "article",
    },
  };
}

export default async function LandingPage({
  params,
}: {
  params: Promise<{ slug: string; locale: Locale }>;
}) {
  const { slug, locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landingPages");

  const page = findLandingPage(slug, locale);

  if (!page) {
    notFound();
  }

  const categorySlug = getCategorySlug(page.category) || null;

  const recommendedServices = page.recommendedServices;
  const relatedService = page.relatedService ?? null;

  const relatedServiceIssues = relatedService?.issues ?? [];

  // Map related service name
  const relatedServiceName = relatedService?.name ?? "";

  return (
    <PageLayout>
      {/* Hero banner */}
      <section>
        <Container noPaddingMobile>
          <Banner
            color="bg-white border-y md:border border-black/10"
          >
            <div className="max-w-3xl">
              <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl lg:text-5xl text-brand-green mb-4">
                {page.title}
              </h1>
              <p className="text-[#1a1a1a] text-base sm:text-lg mb-6">
                {page.description}
              </p>
              {categorySlug && (
                <Link
                  href={`/services/${categorySlug}`}
                  className="inline-block py-2.5 px-6 bg-brand-green text-white rounded-full font-semibold text-sm hover:opacity-90 transition-opacity no-underline"
                >
                  {t("exploreAlternatives")}
                </Link>
              )}
            </div>
          </Banner>
        </Container>
      </section>

      {/* Main content */}
      <section>
        <Container>
          <div
            className="mdx-content prose prose-lg max-w-3xl mx-auto
 prose-headings:font-heading prose-headings:text-brand-navy
 prose-h2:text-2xl prose-h2:sm:text-3xl prose-h2:mt-12 prose-h2:mb-6
 prose-p:text-gray-700 prose-p:leading-relaxed
 prose-li:text-gray-700
 prose-strong:text-brand-navy
 prose-a:text-brand-green prose-a:no-underline hover:prose-a:underline
 prose-table:w-full prose-th:text-left prose-th:text-brand-navy prose-th:text-sm
 prose-td:text-sm prose-td:py-2"
          >
            {page.content && <RichText data={page.content} locales={page.locales} />}
          </div>
        </Container>
      </section>

      {/* Related service issues */}
      {relatedServiceIssues.length > 0 && (
        <section>
          <Container noPaddingMobile>
            <div className="bg-brand-red/5 md:rounded-3xl p-6 sm:p-8 md:p-10">
              <SectionHeading>{t("whySwitch")}</SectionHeading>
              <ul className="space-y-3 max-w-3xl">
                {relatedServiceIssues.map((issue: string, index: number) => (
                  <li key={index} className="flex items-start gap-3 text-gray-700">
                    <span aria-hidden="true" className="text-brand-red mt-1 flex-shrink-0">&#9679;</span>
                    <span>{issue}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Container>
        </section>
      )}

      {/* Recommended alternatives */}
      {recommendedServices.length > 0 && (
        <section>
          <Container noPaddingMobile>
            <SectionHeading>{t("recommendedAlternatives")}</SectionHeading>
            <div className="flex flex-col gap-6">
              {recommendedServices.map((service) => (
                <RecommendedAlternative
                  key={service.name}
                  service={service}
                  sourceService={relatedServiceName}
                />
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* View all alternatives link */}
      {categorySlug && (
        <section>
          <Container>
            <div className="text-center">
              <Link
                href={`/services/${categorySlug}`}
                className="inline-block py-3 px-8 bg-brand-navy text-white rounded-full font-semibold text-base hover:opacity-90 transition-opacity no-underline"
              >
                {t("viewAllAlternatives")}
              </Link>
            </div>
          </Container>
        </section>
      )}

      {/* Newsletter CTA */}
      <NewsletterCta />
    </PageLayout>
  );
}
