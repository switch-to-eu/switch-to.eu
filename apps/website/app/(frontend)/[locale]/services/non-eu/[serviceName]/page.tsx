import { getAllServices } from "@/lib/content/loader";
import { notFound, redirect } from "next/navigation";
import { Link } from "@switch-to-eu/i18n/navigation";
import { SidebarAlternative } from "@/components/non-eu/SidebarAlternative";
import { ServiceCard } from "@/components/ui/ServiceCard";
import { SuggestServiceCard } from "@/components/ui/SuggestServiceCard";
import { ServiceSubNav } from "@/components/ui/ServiceSubNav";
import { TabsContent } from "@switch-to-eu/ui/components/tabs";
import { GainLosePanel } from "@/components/non-eu/GainLosePanel";
import { WhereYourDataGoes } from "@/components/non-eu/WhereYourDataGoes";
import { RecentNews } from "@/components/non-eu/RecentNews";
import { WhatPeopleSay } from "@/components/non-eu/WhatPeopleSay";
import { FaqAccordion } from "@/components/non-eu/FaqAccordion";
import { Sources } from "@/components/non-eu/Sources";
import { RichText } from "@/components/rich-text";

import { getTranslations, getFormatter, setRequestLocale } from "next-intl/server";
import type { Metadata, ResolvingMetadata } from "next";
import { Locale } from "next-intl";
import { pageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbJsonLd } from "@/lib/structured-data";
import { RegionBadge } from "@/components/ui/RegionBadge";
import { Container } from "@switch-to-eu/blocks/components/container";
import { SectionHeading } from "@switch-to-eu/blocks/components/section-heading";
import { Banner } from "@switch-to-eu/blocks/components/banner";
import type { Service, Guide } from "@/lib/content/types";
import {
  getCategorySlug,
  getCategoryBySlug,
  getEuServicesByCategory,
  getMigrationGuidesForPair,
  getResolvedRelation,
  getServiceBySlugAnyRegion,
} from "@/lib/services";

const WHY_SWITCH_KEY = "overview";

interface TabSpec {
  key: string;
  label: string;
}

type Translator = (key: string, values?: Record<string, string>) => string;

function buildTabs(service: Service, t: Translator): TabSpec[] {
  const tabs: TabSpec[] = [
    { key: WHY_SWITCH_KEY, label: t("redesign.tabs.overview") },
  ];

  const hasVoices =
    !!service.userSentiment?.summary ||
    (service.redditMentions?.length ?? 0) > 0;
  if (hasVoices) {
    tabs.push({ key: "voices", label: t("redesign.tabs.voices") });
  }

  const hasPrivacy =
    !!service.parentCompany ||
    !!service.headquarters ||
    (service.dataStorageLocations?.length ?? 0) > 0 ||
    typeof service.openSource === "boolean" ||
    (service.recentNews?.length ?? 0) > 0;
  if (hasPrivacy) {
    tabs.push({ key: "privacy", label: t("redesign.tabs.privacy") });
  }

  const hasFaq = (service.faqs?.length ?? 0) > 0;
  if (hasFaq) {
    tabs.push({ key: "faq", label: t("redesign.tabs.faq") });
  }

  const hasSources = (service.sourceUrls?.length ?? 0) > 0;
  if (hasSources) {
    tabs.push({ key: "sources", label: t("redesign.tabs.sources") });
  }

  return tabs;
}

export function generateStaticParams() {
  const docs = getAllServices("en").filter((s) => s.region === "non-eu");

  return docs.map((service) => ({
    serviceName: service.slug,
  }));
}

export async function generateMetadata(
  {
    params,
  }: {
    params: Promise<{ locale: string; serviceName: string }>;
  },
  parent: ResolvingMetadata
): Promise<Metadata> {
  const { serviceName, locale } = await params;
  setRequestLocale(locale as Locale);

  const service = await getServiceBySlugAnyRegion(serviceName, locale);

  if (!service) {
    return {
      title: "Service Not Found",
    };
  }

  const categorySlug = getCategorySlug(service.category);

  const tags = service.tags ?? [];

  const title =
    service.metaTitle || `EU Alternatives to ${service.name} | switch-to.eu`;
  const description =
    service.metaDescription || service.oneLineProblem || service.description;

  return {
    ...(await pageMetadata({
      parent,
      path: `services/non-eu/${serviceName}`,
      locale,
      title,
      description,
      locales: service.locales,
    })),
    keywords: [
      service.name,
      categorySlug,
      "non-EU service",
      "service migration",
      "EU alternatives",
      ...tags,
    ],
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; serviceName: string }>;
}) {
  const { serviceName, locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("services.detail.nonEu");
  const tTabs = await getTranslations("services.detail.tabs");
  const format = await getFormatter();

  const service = await getServiceBySlugAnyRegion(serviceName, locale);

  if (!service) {
    notFound();
  }

  if (service.region !== "non-eu") {
    redirect(`/${locale}/services/eu/${serviceName}`);
  }

  const issues = service.issues ?? [];

  const resolvedAlternative = getResolvedRelation<Service>(
    service.recommendedAlternative
  );

  const migrationGuides: Guide[] = resolvedAlternative
    ? await getMigrationGuidesForPair(service.id, resolvedAlternative.id, locale)
    : [];

  const categorySlug = getCategorySlug(service.category);

  const categoryDoc = categorySlug
    ? await getCategoryBySlug(categorySlug, locale)
    : null;

  const euAlternatives: Service[] = categoryDoc
    ? await getEuServicesByCategory(categoryDoc.id, locale, 50)
    : [];

  const otherAlternatives = resolvedAlternative
    ? euAlternatives.filter((alt) => alt.id !== resolvedAlternative.id)
    : euAlternatives;

  const tabs = buildTabs(service, t);

  const gdpr = service.gdprCompliance ?? "unknown";
  const gdprDotClass =
    gdpr === "compliant"
      ? "bg-brand-green"
      : gdpr === "partial"
        ? "bg-brand-yellow"
        : gdpr === "non-compliant"
          ? "bg-brand-cream"
          : "bg-white/40";

  const lastReviewedLabel = service.lastResearchedAt
    ? format.dateTime(new Date(service.lastResearchedAt), {
        year: "numeric",
        month: "long",
      })
    : null;

  const tNav = await getTranslations("navigation");

  return (
    <main className="flex flex-col">
      <JsonLd
        data={breadcrumbJsonLd(locale, [
          { name: tNav("home"), path: "" },
          { name: service.category.title, path: `services/${categorySlug}` },
          { name: service.name, path: `services/non-eu/${serviceName}` },
        ])}
      />
      {/* Hero */}
      <Container noPaddingMobile>
        <Link
          href={`/services/${categorySlug}`}
          className="inline-flex items-center gap-1.5 text-brand-green/80 text-sm mb-3 px-3 md:px-0 pt-2 no-underline hover:text-brand-green transition-colors"
        >
          <span>
            {t("redesign.heroBack", { category: service.category.shortTitle })}
          </span>
        </Link>

        <Banner
          color="bg-white border-y md:border border-black/10"
        >
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-3">
              <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl text-[#1a1a1a]">
                {t("redesign.h1Template", { name: service.name })}
              </h1>
              <div className="flex-shrink-0">
                <RegionBadge region={service.region} />
              </div>
            </div>

            <p className="text-[#1a1a1a] text-base sm:text-lg mb-5 max-w-2xl leading-relaxed">
              {service.oneLineProblem || service.description}
            </p>

            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 bg-black/5 text-[#1a1a1a] rounded-full px-3 py-1 text-sm">
                <span
                  aria-hidden
                  className={`w-2 h-2 rounded-full ${gdprDotClass}`}
                />
                {t(`redesign.gdprBadge.${gdpr}`)}
              </span>
              {service.headquarters && (
                <span className="inline-flex items-center bg-black/5 text-[#1a1a1a] rounded-full px-3 py-1 text-sm">
                  {service.headquarters}
                </span>
              )}
              {lastReviewedLabel && (
                <span className="inline-flex items-center bg-black/5 text-[#1a1a1a] rounded-full px-3 py-1 text-sm">
                  {t("redesign.trustStrip.lastReviewed", {
                    date: lastReviewedLabel,
                  })}
                </span>
              )}
              {(service.sourceUrls?.length ?? 0) > 0 && (
                // eslint-disable-next-line @next/next/no-html-link-for-pages -- the link changes only the query of the current page.
                <a
                  href="?tab=sources"
                  className="inline-flex items-center bg-black/5 text-[#1a1a1a] rounded-full px-3 py-1 text-sm no-underline hover:bg-black/10 transition-colors"
                >
                  {t("redesign.trustStrip.sourcesCount", {
                    count: service.sourceUrls?.length ?? 0,
                  })}
                </a>
              )}
            </div>
          </div>
        </Banner>
      </Container>

      <div className="flex flex-col gap-(--space-section) pb-10 md:pb-12">
        <ServiceSubNav tabs={tabs} label={tTabs("navLabel")}>
          <Container className="pt-8 md:pt-12">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
              {/* Sidebar (source order first so mobile shows the answer right after the hero) */}
              {resolvedAlternative && (
                <div className="lg:col-start-2 lg:row-start-1">
                  <SidebarAlternative
                    service={resolvedAlternative}
                    sourceService={service.name}
                    migrationGuides={migrationGuides}
                  />
                </div>
              )}

              <div className="min-w-0 lg:col-start-1 lg:row-start-1">
                <TabsContent
                  value={WHY_SWITCH_KEY}
                  className="space-y-8 sm:space-y-10"
                >
                  {(issues.length > 0 || service.content) && (
                    <section>
                      <h2 className="font-heading text-2xl sm:text-3xl text-brand-green mb-5">
                        {t("redesign.whyPeopleSwitch", { name: service.name })}
                      </h2>
                      {issues.length > 0 && (
                        <ul className="space-y-2 mb-6">
                          {issues.map((issue, i) => (
                            <li
                              key={i}
                              className="flex gap-2.5 text-sm sm:text-base text-foreground"
                            >
                              <span
                                aria-hidden
                                className="text-brand-orange shrink-0 mt-0.5"
                              >
                                &#9888;
                              </span>
                              <span>{issue}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {service.content && (
                        <div className="mdx-content prose prose-sm sm:prose max-w-[38rem]">
                          <RichText data={service.content} locales={service.locales} />
                        </div>
                      )}
                    </section>
                  )}

                  {resolvedAlternative && (
                    <GainLosePanel
                      service={service}
                      recommendedName={resolvedAlternative.name}
                    />
                  )}
                </TabsContent>

                {tabs.some((tab) => tab.key === "voices") && (
                  <TabsContent value="voices" className="space-y-8 sm:space-y-10">
                    <WhatPeopleSay service={service} />
                  </TabsContent>
                )}

                {tabs.some((tab) => tab.key === "privacy") && (
                  <TabsContent value="privacy" className="space-y-8 sm:space-y-10">
                    <WhereYourDataGoes service={service} />
                    <RecentNews service={service} />
                  </TabsContent>
                )}

                {tabs.some((tab) => tab.key === "faq") && (
                  <TabsContent value="faq" className="space-y-8 sm:space-y-10">
                    <FaqAccordion service={service} />
                  </TabsContent>
                )}

                {tabs.some((tab) => tab.key === "sources") && (
                  <TabsContent value="sources" className="space-y-8 sm:space-y-10">
                    <Sources service={service} />
                  </TabsContent>
                )}
              </div>
            </div>
          </Container>
        </ServiceSubNav>

        {otherAlternatives.length > 0 && (
          <Container noPaddingMobile>
            <SectionHeading>{t("redesign.otherAlternatives")}</SectionHeading>
            <div className="card-grid">
              {otherAlternatives.map((alt, index) => (
                <ServiceCard
                  key={alt.name}
                  service={alt}
                  showCategory={false}
                  colorIndex={index}
                />
              ))}
              <SuggestServiceCard colorIndex={otherAlternatives.length} />
            </div>
          </Container>
        )}
      </div>
    </main>
  );
}
