"use client";

import { Link } from "@switch-to-eu/i18n/navigation";
import { useTranslations } from "next-intl";
import { Container } from "@switch-to-eu/blocks/components/container";
import { Banner } from "@switch-to-eu/blocks/components/banner";
import { AffiliateDisclosure } from "@/components/ui/AffiliateDisclosure";

export function ServiceCta({
  serviceName,
  serviceUrl,
  guideHref,
  sourceServiceName,
  affiliate = false,
}: {
  serviceName: string;
  serviceUrl: string;
  /** serviceUrl is an affiliate link: mark it sponsored and show the disclosure. */
  affiliate?: boolean;
  guideHref?: string | null;
  sourceServiceName?: string | null;
}) {
  const t = useTranslations("services.detail");

  return (
    <section>
      <Container noPaddingMobile>
        <Banner
          color="bg-white border-y md:border border-black/10"
          contentClassName="text-center max-w-2xl mx-auto"
        >
          <h2 className="font-heading text-3xl md:text-4xl text-brand-green mb-4">
            {t("cta.title", { service: serviceName })}
          </h2>
          <p className="text-[#1a1a1a] text-base sm:text-lg mb-8">
            {t("cta.description")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={serviceUrl}
              target="_blank"
              rel={affiliate ? "sponsored noopener noreferrer" : "noopener noreferrer"}
              className="inline-block px-4 sm:px-8 py-2 sm:py-3 border-2 border-brand-green bg-brand-green text-white font-semibold rounded-full hover:opacity-90 transition-opacity text-xs sm:text-sm no-underline text-center"
            >
              {t("tryService", { service: serviceName })}
            </a>
            {guideHref && sourceServiceName && (
              <Link
                href={guideHref}
                className="inline-block px-4 sm:px-8 py-2 sm:py-3 border-2 border-brand-green text-brand-green font-semibold rounded-full hover:bg-brand-green hover:text-white transition-colors text-xs sm:text-sm no-underline text-center"
              >
                {t("switchFrom", { service: sourceServiceName })}
              </Link>
            )}
          </div>
          {affiliate && (
            <AffiliateDisclosure className="mt-4 text-gray-700 hover:text-gray-900 decoration-gray-400" />
          )}
        </Banner>
      </Container>
    </section>
  );
}
