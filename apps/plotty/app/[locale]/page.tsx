import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, useTranslations } from "next-intl";
import { routing } from "@switch-to-eu/i18n/routing";
import { createPageMetadata } from "@switch-to-eu/i18n/seo";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Banner } from "@switch-to-eu/blocks/components/banner";
import { Container } from "@switch-to-eu/blocks/components/container";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";
import { Button } from "@switch-to-eu/ui/components/button";
import { ExamplePoll } from "@components/example-poll";

export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return createPageMetadata(parent, "", locale);
}

const steps = ["step1", "step2", "step3"] as const;

export default function Home() {
  const t = useTranslations("HomePage");

  return (
    <PageLayout as="div">
      <Container noPaddingMobile>
        <Banner
          color="bg-brand-navy"
          // These shapes float by default, and here they stand still
          className="[&_.animate-shape-float]:animate-none"
          shapes={[
            {
              shape: "sunburst",
              className: "-top-16 -left-16 size-56",
              opacity: 0.08,
            },
            {
              shape: "flower",
              className: "-right-20 -bottom-24 size-72",
              opacity: 0.08,
            },
          ]}
          contentClassName="grid items-center gap-10 lg:grid-cols-2 lg:gap-16"
        >
          <div>
            <h1 className="font-heading text-4xl leading-tight text-balance text-brand-pink uppercase sm:text-5xl md:text-6xl">
              {t("hero.title")}
            </h1>
            <p className="mt-5 max-w-prose text-lg text-white">
              {t("hero.description")}
            </p>
            <Button
              asChild
              size="lg"
              className="mt-8 bg-brand-pink px-8 font-semibold text-[#1a1a1a] hover:bg-white"
            >
              <Link href="/create">{t("hero.cta")}</Link>
            </Button>
          </div>
          <ExamplePoll />
        </Banner>
      </Container>

      <Container className="px-6 pb-8 md:pb-0">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <section>
            <h2 className="mb-6 font-heading text-3xl text-tool-primary uppercase sm:text-4xl">
              {t("howItWorks.title")}
            </h2>
            <ol className="space-y-6">
              {steps.map((step, index) => (
                <li key={step} className="flex gap-4">
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-tool-primary font-semibold text-white"
                  >
                    {index + 1}
                  </span>
                  <div className="max-w-prose pt-1">
                    <h3 className="font-sans text-lg leading-snug font-semibold">
                      {t(`howItWorks.${step}.title`)}
                    </h3>
                    <p className="mt-1">{t(`howItWorks.${step}.description`)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="self-start rounded-3xl bg-tool-surface p-6 text-tool-surface-foreground sm:p-8">
            <h2 className="mb-4 font-heading text-3xl uppercase [word-spacing:0.12em] sm:text-4xl">
              {t("privacy.title")}
            </h2>
            <div className="max-w-prose space-y-3">
              <p>{t("privacy.content")}</p>
              <p>{t("privacy.metadata")}</p>
              <p>
                <Link href="/privacy" className="font-semibold underline">
                  {t("privacy.link")}
                </Link>
              </p>
            </div>
          </section>
        </div>
      </Container>
    </PageLayout>
  );
}
