import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { routing } from "@switch-to-eu/i18n/routing";
import { createPageMetadata } from "@switch-to-eu/i18n/seo";
import { hasLocale, useTranslations } from "next-intl";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";
import { ArrowRight, Bot } from "lucide-react";
import { Banner } from "@switch-to-eu/blocks/components/banner";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";
import { Container } from "@switch-to-eu/blocks/components/container";

export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return createPageMetadata(parent, "", locale);
}

export default function HomePage() {
  const t = useTranslations("HomePage");

  return (
    <PageLayout paddingBottomMobile>
      <Container noPaddingMobile>
        <Banner
          color="bg-brand-orange"
          shapes={[
            {
              shape: "spark",
              className:
                "-top-8 -right-8 size-32 sm:size-52 [&_svg]:animate-none",
              opacity: 0.12,
            },
            {
              shape: "blob",
              className:
                "-bottom-10 -left-10 size-32 sm:size-44 [&_svg]:animate-none",
              opacity: 0.1,
            },
          ]}
          contentClassName="mx-auto max-w-3xl text-center"
        >
          <h1 className="font-heading text-4xl uppercase leading-tight text-balance text-white sm:text-5xl md:text-6xl">
            {t("hero.title")}
          </h1>
          {/* 24px: white on this orange is 3.8:1, enough for large text only */}
          <p className="mt-4 text-2xl leading-snug text-balance text-white">
            {t("hero.description")}
          </p>
          <Button
            asChild
            size="lg"
            className="mt-8 bg-tool-accent px-8 font-semibold text-tool-accent-foreground hover:bg-tool-accent/90 [--focus-ring-gap:var(--brand-orange)] [--ring:#ffffff]"
          >
            <Link href="/create">{t("hero.cta")}</Link>
          </Button>
        </Banner>
      </Container>

      <Container>
        <h2 className="font-heading text-3xl uppercase text-tool-primary sm:text-4xl">
          {t("howItWorks.title")}
        </h2>
        <ol className="mt-6 grid rounded-3xl border border-black/10 bg-card max-md:divide-y max-md:divide-black/10 md:grid-cols-3 md:divide-x md:divide-black/10">
          {(["step1", "step2", "step3"] as const).map((step, index) => (
            <li key={step} className="p-6 sm:p-8">
              <h3 className="font-heading text-2xl uppercase text-tool-primary">
                {index + 1}. {t(`howItWorks.${step}.title`)}
              </h3>
              <p className="mt-2 max-w-prose text-base text-muted-foreground">
                {t(`howItWorks.${step}.description`)}
              </p>
            </li>
          ))}
        </ol>
      </Container>

      <Container noPaddingMobile>
        <Banner
          color="bg-tool-surface"
          shapes={[
            {
              shape: "pebble",
              className: "-top-10 -right-10 size-28 sm:size-40 [&_svg]:animate-none",
              opacity: 0.2,
            },
          ]}
          contentClassName="text-tool-surface-foreground"
        >
          <h2 className="font-heading text-3xl uppercase sm:text-4xl">
            {t("limits.title")}
          </h2>
          <ul className="mt-5 max-w-3xl list-disc space-y-3 pl-5 text-lg">
            <li>{t("limits.copy")}</li>
            <li>{t("limits.link")}</li>
            <li>{t("limits.recover")}</li>
          </ul>
        </Banner>
      </Container>

      <Container>
        <Link
          href="/mcp"
          className="flex items-center gap-4 rounded-3xl border border-black/10 bg-card p-6 transition-colors hover:border-tool-primary sm:p-8"
        >
          <Bot className="size-7 shrink-0 text-tool-primary" aria-hidden />
          <span className="flex-1">
            <span className="block font-heading text-2xl uppercase text-tool-primary">
              {t("mcp.title")}
            </span>
            <span className="mt-1 block text-base text-muted-foreground">
              {t("mcp.description")}
            </span>
          </span>
          <ArrowRight
            className="size-5 shrink-0 text-tool-primary"
            aria-hidden
          />
        </Link>
      </Container>
    </PageLayout>
  );
}
