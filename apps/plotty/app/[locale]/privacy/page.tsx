import type { Metadata, ResolvingMetadata } from "next";
import { useTranslations, hasLocale } from "next-intl";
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
  const t = await getTranslations({
    locale,
    namespace: "layout.pages.privacy",
  });
  return createPageMetadata(parent, "privacy", locale, {
    title: t("title"),
    description: t("description"),
  });
}

/** Each entry is a key below `sections` in the messages, with a title and a description. */
const sections = [
  {
    key: "dataCollection",
    items: [
      "dataCollection.pollData",
      "dataCollection.participantData",
      "dataCollection.technicalData",
      "dataCollection.noData",
    ],
  },
  {
    key: "dataProtection",
    items: [
      "dataProtection.encryption",
      "dataProtection.zeroKnowledge",
      "dataProtection.europeanServers",
      "dataProtection.security",
    ],
  },
  {
    key: "dataRetention",
    items: [
      "dataRetention.automatic",
      "dataRetention.immediate",
      "dataRetention.logs",
    ],
  },
  {
    key: "thirdParty",
    items: [
      "thirdParty.hosting",
      "thirdParty.noTracking",
      "thirdParty.openSource",
    ],
  },
  {
    key: "userRights",
    items: [
      "userRights.access",
      "userRights.deletion",
      "userRights.portability",
      "userRights.noConsent",
    ],
  },
  { key: "international", items: ["international.noTransfers"] },
  { key: "contact", items: ["contact.privacy", "contact.authority"] },
  { key: "changes", items: ["changes.notification", "changes.consent"] },
] as const;

const heading = "font-heading text-3xl text-tool-primary uppercase";

export default function PrivacyPage() {
  const t = useTranslations("PrivacyPage");

  return (
    <div className="mx-auto max-w-3xl space-y-12 px-6 py-12 sm:py-16">
      <header className="space-y-4">
        <h1 className="font-heading text-4xl text-tool-primary uppercase sm:text-5xl">
          {t("hero.title")}
        </h1>
        <p className="text-lg">{t("hero.subtitle")}</p>
        <p className="text-sm">{t("hero.lastUpdated")}</p>
      </header>

      <section className="rounded-3xl border border-black/10 bg-card p-6 sm:p-8">
        <h2 className={heading}>{t("summary.title")}</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          {(t.raw("summary.points") as string[]).map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={heading}>{t("sections.whoWeAre.title")}</h2>
        <p className="mt-4 leading-relaxed">
          {t("sections.whoWeAre.content")}
        </p>
      </section>

      {sections.map(({ key, items }) => (
        <section key={key}>
          <h2 className={heading}>{t(`sections.${key}.title`)}</h2>
          {key === "dataCollection" && (
            <p className="mt-4">{t("sections.dataCollection.subtitle")}</p>
          )}
          <div className="mt-4 space-y-5">
            {items.map((item) => (
              <div key={item}>
                <h3 className="font-sans text-lg font-semibold">
                  {t(`sections.${item}.title`)}
                </h3>
                <p className="mt-1 leading-relaxed">
                  {t(`sections.${item}.description`)}
                </p>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
