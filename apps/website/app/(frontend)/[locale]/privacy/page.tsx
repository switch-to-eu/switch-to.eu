import { Container } from "@switch-to-eu/blocks/components/container";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";
import { findPage } from "@/lib/content/loader";
import { RichText } from "@/components/rich-text";
import { pageMetadata } from "@/lib/seo";
import type { Metadata, ResolvingMetadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "next-intl";

import { notFound } from "next/navigation";

export async function generateMetadata(
  { params }: { params: Promise<{ locale: Locale }> },
  parent: ResolvingMetadata
): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("privacy");

  return pageMetadata({
    parent,
    path: "privacy",
    locale,
    title: t("title"),
    description: t("description"),
    locales: findPage("privacy", locale)?.locales,
  });
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const page = findPage("privacy", locale);

  if (!page) {
    notFound();
  }

  return (
    <PageLayout paddingTopMobile paddingBottomMobile>
      <section>
        <Container>
          <div className="max-w-4xl mx-auto">
            <div className="wide-tables mdx-content prose prose-lg max-w-none">
              <RichText data={page.content} locales={page.locales} />
            </div>
          </div>
        </Container>
      </section>
    </PageLayout>
  );
}
