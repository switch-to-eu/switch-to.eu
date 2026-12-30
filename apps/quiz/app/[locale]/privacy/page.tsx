import type { Metadata, ResolvingMetadata } from "next";
import { hasLocale, useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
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

const SECTIONS = ["encryption", "readable", "deletion", "browser", "mcp"] as const;

export default function PrivacyPage() {
  const t = useTranslations("privacy");

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <h1 className="mb-8 font-heading text-4xl uppercase text-tool-primary sm:text-5xl">{t("title")}</h1>
      <div className="space-y-8">
        {SECTIONS.map((key) => (
          <section key={key}>
            <h2 className="mb-2 font-heading text-2xl uppercase text-tool-primary">{t(`${key}.title`)}</h2>
            <p className="max-w-[65ch] text-lg">{t(`${key}.description`)}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
