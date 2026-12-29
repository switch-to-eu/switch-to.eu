import { AnalysisClient } from "@/components/domain-analyzer/AnalysisClient";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { Locale } from "next-intl";
import { parsePublicHostname } from "@/lib/domain";
import { api } from "@/server/api/trpc-server";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";

function formatDomain(domain: string) {
  return domain.replace(/^(https?:\/\/)?(www\.)?/, "").replace(/\/$/, "");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ domain: string; locale: Locale }>;
}): Promise<Metadata> {
  const { domain, locale } = await params;

  const domainFromUrl = decodeURIComponent(domain);
  const formattedDomain = formatDomain(domainFromUrl);
  const baseUrl = process.env.NEXT_PUBLIC_URL || "https://scan.switch-to.eu";

  return {
    title: `${formattedDomain} | switch-to.eu`,
    description: `Check if ${formattedDomain} uses EU-based services and is EU GDPR compliant.`,
    metadataBase: new URL(baseUrl),
    alternates: {
      canonical: `${baseUrl}/${locale}/domain/${domain}`,
      languages: {
        en: `${baseUrl}/en/domain/${domain}`,
        nl: `${baseUrl}/nl/domain/${domain}`,
        pt: `${baseUrl}/pt/domain/${domain}`,
      },
    },
    openGraph: {
      url: `${baseUrl}/${locale}/domain/${domain}`,
      title: `${formattedDomain} - switch-to.eu`,
      description: `Check if ${formattedDomain} uses EU-based services and is EU GDPR compliant.`,
      siteName: "switch-to.eu",
      locale: locale,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${formattedDomain} - EU Compliance Analysis`,
      description: `Check if ${formattedDomain} uses EU-based services and is EU GDPR compliant.`,
    },
  };
}

export default async function DomainAnalyzerPage({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain } = await params;

  const hostname = parsePublicHostname(decodeURIComponent(domain));
  if (!hostname) notFound();
  const formattedDomain = formatDomain(hostname);

  const initialResults = await api.domain.getCached({ domain: hostname });

  return (
    <PageLayout>
        <AnalysisClient
          domain={hostname}
          formattedDomain={formattedDomain}
          initialResults={initialResults}
        />
    </PageLayout>
  );
}
