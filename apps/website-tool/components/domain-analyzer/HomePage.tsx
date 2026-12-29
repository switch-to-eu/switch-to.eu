import { useTranslations } from "next-intl";

import { Banner } from "@switch-to-eu/blocks/components/banner";
import { Container } from "@switch-to-eu/blocks/components/container";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";

import { STEP_TYPES } from "@/lib/types";
import { DomainForm } from "./DomainForm";
import { STEP_ICONS } from "./step-icons";

export function HomePage() {
  const t = useTranslations("home");
  const analyzerT = useTranslations("domainAnalyzer");

  return (
    <PageLayout paddingBottomMobile>
      <Container noPaddingMobile>
        <Banner
          color="bg-tool-primary"
          shapes={[
            {
              shape: "sunburst",
              className: "-top-8 -right-8 w-40 h-40 sm:w-52 sm:h-52",
              opacity: 0.1,
              duration: "0s",
            },
            {
              shape: "blob",
              className: "-bottom-6 -left-6 w-32 h-32 sm:w-40 sm:h-40",
              opacity: 0.1,
              duration: "0s",
            },
          ]}
          contentClassName="mx-auto max-w-2xl text-center"
        >
          <h1 className="mb-8 font-heading text-4xl uppercase text-balance text-brand-yellow sm:text-5xl md:text-6xl">
            {t.rich("pageTitle", {
              nowrap: (text) => <span className="whitespace-nowrap">{text}</span>,
            })}
          </h1>
          <div className="mx-auto max-w-xl">
            <DomainForm />
          </div>
        </Banner>
      </Container>

      <Container>
        <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[1fr_2fr]">
          <div>
            <h2 className="font-heading text-3xl uppercase text-balance text-tool-primary sm:text-4xl">
              {t("checksTitle")}
            </h2>
            <p className="mt-4 max-w-prose text-sm leading-relaxed">
              {analyzerT("limits")}
            </p>
          </div>
          <dl className="divide-y divide-black/10 rounded-3xl border border-black/10 bg-white px-5 sm:px-8">
            {STEP_TYPES.map((type) => {
              const Icon = STEP_ICONS[type];
              return (
                <div
                  key={type}
                  className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[13rem_1fr] sm:py-5"
                >
                  <dt className="flex items-center gap-3 self-start font-semibold text-tool-primary">
                    <Icon className="size-5 shrink-0" aria-hidden="true" />
                    {analyzerT(`services.${type}`)}
                  </dt>
                  <dd className="pl-8 sm:pl-0">{t(`checks.${type}`)}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      </Container>
    </PageLayout>
  );
}
