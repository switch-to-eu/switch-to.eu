import { Container } from "@switch-to-eu/blocks/components/container";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "next-intl";
import type { Metadata, ResolvingMetadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Banner } from "@switch-to-eu/blocks/components/banner";
import { BrandCard } from "@switch-to-eu/blocks/components/brand-card";
import { getCardColor } from "@/lib/quiet-palette";
import { SectionHeading } from "@switch-to-eu/blocks/components/section-heading";

const CONTRIBUTION_CARDS = [
  { titleKey: "cards.migration.title", descKey: "cards.migration.description", ctaKey: "cards.migration.cta", href: "/contribute/guide", colorIndex: 0, shape: "spark" },
  { titleKey: "cards.tester.title", descKey: "cards.tester.description", ctaKey: "cards.tester.cta", href: "/feedback", colorIndex: 1, shape: "cloud" },
  { titleKey: "cards.discover.title", descKey: "cards.discover.description", ctaKey: "cards.discover.cta", href: "/feedback", colorIndex: 2, shape: "tulip" },
  { titleKey: "cards.technical.title", descKey: "cards.technical.description", ctaKey: "cards.technical.cta", href: "https://github.com/switch-to-eu/switch-to.eu/", external: true, colorIndex: 3, shape: "speech" },
  { titleKey: "cards.ideas.title", descKey: "cards.ideas.description", ctaKey: "cards.ideas.cta", href: "/feedback", colorIndex: 4, shape: "heart" },
  { titleKey: "cards.translate.title", descKey: "cards.translate.description", ctaKey: "cards.translate.cta", href: "mailto:hi@switch-to.eu", external: true, colorIndex: 5, shape: "sunburst" },
] as const;

export async function generateMetadata(
  { params }: { params: Promise<{ locale: Locale }> },
  parent: ResolvingMetadata
): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contribute");

  return pageMetadata({
    parent,
    path: "contribute",
    locale,
    title: t("meta.title"),
    description: t("meta.description"),
  });
}

export default async function ContributePage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contribute");

  return (
    <PageLayout>
      {/* Hero Section */}
      <section>
        <Container noPaddingMobile>
          <Banner
            color="bg-brand-green"
            shapes={[
              {
                shape: "sunburst",
                className: "-top-16 -right-16 w-56 h-56 sm:w-72 sm:h-72",
                color: "text-brand-sage",
                opacity: 0.12,
                duration: "14s",
              },
            ]}
          >
            <h1 className="font-heading text-4xl sm:text-5xl leading-[1.02] text-brand-yellow mb-4">
              {t("hero.title")}
            </h1>
            <p className="max-w-2xl text-white text-base sm:text-lg leading-relaxed">
              {t("hero.description")}
            </p>
          </Banner>
        </Container>
      </section>

      {/* Contribution Cards Section */}
      <section>
        <Container noPaddingMobile>
          <SectionHeading>{t("helpSection.title")}</SectionHeading>

          <div className="card-grid [--card-min:20rem]">
            {CONTRIBUTION_CARDS.map((card) => (
              <BrandCard
                key={card.titleKey}
                colorIndex={card.colorIndex}
                colors={getCardColor(card.colorIndex)}
                title={t(card.titleKey)}
                description={t(card.descKey)}
                ctaText={t(card.ctaKey)}
                href={card.href}
                external={"external" in card ? card.external : undefined}
              />
            ))}
          </div>
        </Container>
      </section>

      {/* Why Your Contribution Matters Section */}
      <section>
        <Container noPaddingMobile>
          <Banner
            color="bg-white border-y md:border border-black/10"
            contentClassName="grid gap-x-12 gap-y-4 lg:grid-cols-2"
          >
            <h2 className="font-heading text-3xl sm:text-4xl text-balance text-brand-green">
              {t("whyMatters.title")}
            </h2>
            <p className="max-w-2xl text-[#1a1a1a] text-base sm:text-lg">
              {t("whyMatters.description")}
            </p>
          </Banner>
        </Container>
      </section>
    </PageLayout>
  );
}
