import type { Metadata, ResolvingMetadata } from "next";
import { hasLocale, useLocale, useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@switch-to-eu/i18n/routing";
import { createPageMetadata } from "@switch-to-eu/i18n/seo";
import { mainSiteUrl } from "@switch-to-eu/blocks/data/main-site";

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

const SECTIONS = ["stored", "access", "deletion", "ip", "browser", "feedback"] as const;

export default function PrivacyPage() {
  const t = useTranslations("PrivacyPage");
  const locale = useLocale();

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="font-heading text-4xl uppercase text-tool-primary sm:text-5xl">
        {t("title")}
      </h1>
      {SECTIONS.map((section) => (
        <section key={section} className="mt-8 space-y-2 leading-relaxed">
          <h2 className="font-heading text-2xl uppercase text-tool-primary">
            {t(`sections.${section}.title`)}
          </h2>
          <p>{t(`sections.${section}.body`)}</p>
          <p>{t(`sections.${section}.extra`)}</p>
        </section>
      ))}
      <p className="mt-10 border-t border-black/10 pt-6 leading-relaxed">
        {t.rich("more", {
          link: (chunks) => (
            <a href={mainSiteUrl(locale, "/privacy")} className="text-tool-primary underline">
              {chunks}
            </a>
          ),
        })}
      </p>
    </div>
  );
}
