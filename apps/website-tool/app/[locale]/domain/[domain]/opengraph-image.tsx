import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import {
  generateToolOgImage,
  ogContentType,
  ogSize,
} from "@switch-to-eu/blocks/og/og-image";
import { routing } from "@switch-to-eu/i18n/routing";

import { parsePublicHostname } from "@/lib/domain";
import { summarize, summaryCounts } from "@/lib/verdict";
import { getCachedScan } from "@/server/lib/cached-scan";

export const alt = "EU-Scan by switch-to.eu";
export const size = ogSize;
export const contentType = ogContentType;

const MAX_TITLE_LENGTH = 40;

export default async function Image({
  params,
}: {
  params: Promise<{ domain: string; locale: string }>;
}) {
  const { domain, locale } = await params;
  const hostname = parsePublicHostname(decodeURIComponent(domain));
  if (!hasLocale(routing.locales, locale) || !hostname) notFound();

  const t = await getTranslations({ locale, namespace: "domainAnalyzer" });
  const scan = await getCachedScan(hostname);

  return generateToolOgImage({
    toolId: "eu-scan",
    title:
      hostname.length > MAX_TITLE_LENGTH
        ? `${hostname.slice(0, MAX_TITLE_LENGTH)}…`
        : hostname,
    description: scan
      ? t("metadata.imageResult", {
          counts: summaryCounts(summarize(scan.steps))
            .map(({ key, count }) => t(`summary.${key}`, { count }))
            .join(", "),
        })
      : t("metadata.description", { domain: hostname }),
  });
}
