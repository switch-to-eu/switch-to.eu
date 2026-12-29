import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { routing } from "@switch-to-eu/i18n/routing";
import { createPageMetadata } from "@switch-to-eu/i18n/seo";
import { hasLocale, useTranslations } from "next-intl";
import { ArrowRight, Bot, Eye, Lock, Plus, Timer } from "lucide-react";
import { Button } from "@switch-to-eu/ui/components/button";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Banner } from "@switch-to-eu/blocks/components/banner";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";
import { Container } from "@switch-to-eu/blocks/components/container";
import { getOptionLabel } from "@/lib/questions";

export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return createPageMetadata(parent, "", locale);
}

const STILL_SHAPE = "[&_svg]:animate-none";
const SAMPLE_ANSWER = "b";

export default function HomePage() {
  const t = useTranslations("home");

  return (
    <PageLayout paddingBottomMobile>
      <Container noPaddingMobile>
        <Banner
          color="bg-tool-primary"
          shapes={[
            { shape: "spark", className: `-top-10 -right-10 w-52 h-52 ${STILL_SHAPE}`, opacity: 0.12 },
            { shape: "blob", className: `-bottom-12 -left-10 w-44 h-44 ${STILL_SHAPE}`, opacity: 0.1 },
          ]}
          contentClassName="grid items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
        >
          <div>
            <h1 className="mb-5 font-heading text-5xl leading-none uppercase text-white text-balance sm:text-6xl">
              {t("hero.title")}
            </h1>
            <p className="mb-8 max-w-md text-lg text-white">{t("hero.subtitle")}</p>
            <Button asChild size="lg" className="bg-white text-tool-primary hover:bg-tool-surface hover:text-tool-surface-foreground">
              <Link href="/create">
                <Plus aria-hidden="true" />
                {t("hero.createQuiz")}
              </Link>
            </Button>
          </div>

          {/* What a player sees */}
          <div aria-hidden="true" className="hidden rounded-3xl bg-card p-6 text-foreground sm:block">
            <div className="mb-4 flex items-center justify-between gap-4">
              <p className="text-2xl font-bold text-balance">{t("sample.question")}</p>
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full border-4 border-tool-primary text-xl font-black">
                12
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(["a", "b", "c", "d"] as const).map((option, i) => {
                const isChosen = option === SAMPLE_ANSWER;
                return (
                  <div
                    key={option}
                    className={`flex items-center gap-3 rounded-3xl border px-4 py-3 font-semibold ${
                      isChosen ? "border-tool-primary bg-tool-primary text-white" : "border-input"
                    }`}
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        isChosen ? "bg-white text-tool-primary" : "border border-input"
                      }`}
                    >
                      {getOptionLabel(i)}
                    </span>
                    {t(`sample.${option}`)}
                  </div>
                );
              })}
            </div>
          </div>
        </Banner>
      </Container>

      <Container>
        <h2 className="mb-6 font-heading text-4xl uppercase text-tool-primary">{t("steps.title")}</h2>
        <ol className="grid gap-4 md:grid-cols-3 md:gap-6">
          {(["write", "share", "play"] as const).map((step, i) => (
            <li key={step} className="rounded-3xl border border-black/10 bg-card p-6">
              <span
                aria-hidden="true"
                className="mb-4 flex size-10 items-center justify-center rounded-full bg-tool-surface text-lg font-bold text-tool-surface-foreground"
              >
                {i + 1}
              </span>
              <h3 className="mb-2 font-heading text-2xl uppercase text-tool-primary">
                {t(`steps.${step}.title`)}
              </h3>
              <p>{t(`steps.${step}.description`)}</p>
            </li>
          ))}
        </ol>
      </Container>

      <Container noPaddingMobile>
        <Banner color="bg-tool-surface text-tool-surface-foreground">
          <h2 className="mb-6 font-heading text-4xl uppercase">{t("privacy.title")}</h2>
          <ul className="grid gap-6 text-lg md:grid-cols-3">
            {([
              { icon: Lock, key: "encrypted" },
              { icon: Eye, key: "readable" },
              { icon: Timer, key: "deleted" },
            ] as const).map(({ icon: Icon, key }) => (
              <li key={key} className="flex gap-3">
                <Icon className="mt-1 size-5 shrink-0" aria-hidden="true" />
                {t(`privacy.${key}`)}
              </li>
            ))}
          </ul>
          <Link href="/privacy" className="mt-6 inline-block font-semibold underline underline-offset-4">
            {t("privacy.link")}
          </Link>
        </Banner>
      </Container>

      <Container>
        <Link
          href="/mcp"
          className="flex items-center gap-4 rounded-3xl border border-black/10 bg-card p-6 text-lg font-medium transition-colors hover:border-tool-primary"
        >
          <Bot className="size-6 shrink-0 text-tool-primary" aria-hidden="true" />
          <span className="flex-1">{t("mcp")}</span>
          <ArrowRight className="size-5 shrink-0 text-tool-primary" aria-hidden="true" />
        </Link>
      </Container>
    </PageLayout>
  );
}
