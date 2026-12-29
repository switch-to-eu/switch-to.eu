import type { Metadata, ResolvingMetadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";
import { routing } from "@switch-to-eu/i18n/routing";
import { createPageMetadata } from "@switch-to-eu/i18n/seo";

import { AnalysisClient } from "@/components/domain-analyzer/AnalysisClient";
import { parsePublicHostname } from "@/lib/domain";
import { getCachedScan } from "@/server/lib/cached-scan";

interface PageProps {
  params: Promise<{ domain: string; locale: string }>;
}

async function getParams(params: PageProps["params"]) {
  const { domain, locale } = await params;
  const hostname = parsePublicHostname(decodeURIComponent(domain));
  if (!hasLocale(routing.locales, locale) || !hostname) notFound();
  return { hostname, locale };
}

export async function generateMetadata(
  { params }: PageProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { hostname, locale } = await getParams(params);
  const t = await getTranslations({
    locale,
    namespace: "domainAnalyzer.metadata",
  });
  const { openGraph, ...metadata } = await createPageMetadata(
    parent,
    `domain/${hostname}`,
    locale,
    {
      title: t("title", { domain: hostname }),
      description: t("description", { domain: hostname }),
    },
  );
  // Without images from the home page, Next.js uses opengraph-image.tsx here.
  const pageOpenGraph: Metadata["openGraph"] = { ...openGraph };
  delete pageOpenGraph.images;
  return { ...metadata, openGraph: pageOpenGraph };
}

export default async function DomainAnalyzerPage({ params }: PageProps) {
  const { hostname, locale } = await getParams(params);
  setRequestLocale(locale);

  return (
    <PageLayout className="gap-8 md:gap-10" paddingBottomMobile>
      <AnalysisClient
        key={hostname}
        domain={hostname}
        initialScan={await getCachedScan(hostname)}
      />
    </PageLayout>
  );
}
