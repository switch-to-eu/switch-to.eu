import type { Metadata, ResolvingMetadata } from "next";
import { hasLocale, useLocale, useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";
import { Container } from "@switch-to-eu/blocks/components/container";
import { mainSiteUrl } from "@switch-to-eu/blocks/data/main-site";
import { routing } from "@switch-to-eu/i18n/routing";
import { createPageMetadata } from "@switch-to-eu/i18n/seo";

export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "layout.pages.privacy" });
  return createPageMetadata(parent, "privacy", locale, {
    title: t("title"),
    description: t("description"),
  });
}

const SECTIONS = [
  "dataCollection",
  "encryption",
  "dataRetention",
  "thirdParty",
  "userRights",
  "contact",
] as const;

export default function PrivacyPage() {
  const t = useTranslations("PrivacyPage");
  const locale = useLocale();

  const link = (href: string) =>
    function TextLink(chunks: React.ReactNode) {
      return (
        <a
          href={href}
          className="text-tool-primary underline underline-offset-2 hover:no-underline"
        >
          {chunks}
        </a>
      );
    };
  const links = {
    code: link("https://github.com/switch-to-eu/switch-to.eu"),
    policy: link(mainSiteUrl(locale, "/privacy")),
    email: link("mailto:hi@switch-to.eu"),
  };

  return (
    <PageLayout paddingTopMobile paddingBottomMobile>
      <Container className="max-w-3xl">
        <h1 className="font-heading text-4xl uppercase text-tool-primary sm:text-5xl">
          {t("hero.title")}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {t("hero.lastUpdated")}
        </p>

        <div className="mt-8 rounded-3xl border border-black/10 bg-card p-6 sm:p-8">
          <h2 className="font-heading text-2xl uppercase text-tool-primary">
            {t("summary.title")}
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            {(["encrypted", "account", "deleted", "tracking", "source"] as const).map(
              (point) => (
                <li key={point}>{t.rich(`summary.${point}`, links)}</li>
              ),
            )}
          </ul>
        </div>

        <div className="mt-10 space-y-8">
          {SECTIONS.map((section) => (
            <section key={section}>
              <h2 className="font-heading text-2xl uppercase text-tool-primary">
                {t(`${section}.title`)}
              </h2>
              <p className="mt-2 max-w-prose leading-relaxed">
                {t.rich(`${section}.content`, links)}
              </p>
            </section>
          ))}
        </div>
      </Container>
    </PageLayout>
  );
}
