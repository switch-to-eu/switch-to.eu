import { useLocale, useTranslations } from "next-intl";
import {
  CircleCheck,
  CircleMinus,
  CircleX,
  LoaderCircle,
  TriangleAlert,
} from "lucide-react";

import { mainSiteUrl } from "@switch-to-eu/blocks/data/main-site";
import { Button } from "@switch-to-eu/ui/components/button";
import { cn } from "@switch-to-eu/ui/lib/utils";

import type { AnalysisStep, Service } from "@/lib/types";
import { getOutcome, type Outcome } from "@/lib/verdict";
import { STEP_ICONS } from "./step-icons";

const OUTCOME_STYLES: Record<
  Outcome,
  { icon: typeof CircleX; className: string }
> = {
  eu: { icon: CircleCheck, className: "bg-brand-sage text-brand-green" },
  euFriendly: { icon: CircleCheck, className: "bg-brand-sage text-brand-green" },
  nonEu: { icon: CircleX, className: "bg-brand-red text-white" },
  unknown: { icon: CircleMinus, className: "bg-black/5 text-foreground" },
  none: { icon: CircleMinus, className: "bg-black/5 text-foreground" },
  failed: { icon: TriangleAlert, className: "bg-warning/10 text-warning" },
};

function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  const t = useTranslations("domainAnalyzer.outcome");
  const { icon: Icon, className } = OUTCOME_STYLES[outcome];

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium",
        className,
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {t(outcome)}
    </span>
  );
}

function useCountryName() {
  const locale = useLocale();
  const names = new Intl.DisplayNames(locale === "pt" ? "pt-PT" : locale, {
    type: "region",
  });
  return (code: string) => names.of(code) ?? code;
}

interface StepRowProps {
  step: AnalysisStep;
  onRetry: () => void;
}

export function StepRow({ step, onRetry }: StepRowProps) {
  const t = useTranslations("domainAnalyzer");
  const Icon = STEP_ICONS[step.type];
  const outcome = step.status === "complete" ? getOutcome(step) : null;
  // Each service in a list has its own badge, so the step needs none.
  const isList = Array.isArray(step.details);

  return (
    <li className="grid gap-x-6 gap-y-2 py-5 sm:grid-cols-[13rem_1fr_auto]">
      <h2 className="flex items-center gap-3 self-start py-1 font-sans font-semibold text-tool-primary">
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        {t(`services.${step.type}`)}
      </h2>
      {!isList && (
        <div className="justify-self-start pl-8 sm:order-last sm:pl-0">
          {outcome ? (
            <OutcomeBadge outcome={outcome} />
          ) : (
            <span className="inline-flex items-center gap-1.5 py-1 text-sm">
              <LoaderCircle
                className="size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              {t("details.checking")}
            </span>
          )}
        </div>
      )}
      <div
        className={cn(
          "min-w-0 space-y-2 pl-8 sm:pl-0",
          isList ? "sm:col-span-2" : "py-1",
        )}
      >
        {outcome && <StepDetails step={step} outcome={outcome} />}
        {outcome === "failed" && (
          <Button variant="secondary" onClick={onRetry}>
            {t("details.retry")}
          </Button>
        )}
        {outcome === "nonEu" && <Alternatives step={step} />}
      </div>
    </li>
  );
}

function StepDetails({
  step: { type, details, serverCountry },
  outcome,
}: {
  step: AnalysisStep;
  outcome: Outcome;
}) {
  const t = useTranslations("domainAnalyzer.details");
  const countryName = useCountryName();

  if (Array.isArray(details)) return <ServiceList services={details} />;
  if (outcome === "none") return <p>{t(`none.${type}`)}</p>;
  if (outcome === "failed") return <p>{t("failed")}</p>;

  return (
    <>
      {details && <p className="font-medium wrap-anywhere">{details}</p>}
      {outcome === "unknown" && (
        <p>{t(details ? "unknownOrigin" : "unknownProvider")}</p>
      )}
      {serverCountry && (
        <p>{t("serverLocation", { country: countryName(serverCountry) })}</p>
      )}
    </>
  );
}

function ServiceList({ services }: { services: Service[] }) {
  return (
    <ul className="space-y-2">
      {services.map((service) => (
        <li
          key={service.name}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
        >
          <span className="font-medium">{service.name}</span>
          <OutcomeBadge outcome={getOutcome(service)} />
        </li>
      ))}
    </ul>
  );
}

/** `path` is a page on switch-to.eu, `href` the site of the provider. */
type Alternative = { name: string; country?: string } & (
  | { path: string }
  | { href: string }
);

const ALTERNATIVES: Record<AnalysisStep["type"], Alternative[]> = {
  mx_records: [
    { name: "mailbox.org", country: "DE", path: "/services/eu/mailbox.org" },
    { name: "Tuta", country: "DE", path: "/services/eu/tuta" },
    { name: "Proton Mail", country: "CH", path: "/services/eu/proton-mail" },
  ],
  domain_registrar: [
    { name: "Gandi", country: "FR", href: "https://www.gandi.net/" },
  ],
  hosting: [
    { name: "Hetzner", country: "DE", href: "https://www.hetzner.com/" },
  ],
  services: [
    { name: "Plausible", country: "EE", href: "https://plausible.io/" },
    { name: "Matomo Cloud", href: "https://matomo.org/matomo-cloud" },
  ],
  cdn: [{ name: "Bunny.net", country: "SI", href: "https://bunny.net/" }],
};

function Alternatives({ step }: { step: AnalysisStep }) {
  const t = useTranslations("domainAnalyzer.alternatives");
  const locale = useLocale();
  const countryName = useCountryName();
  const linkClass =
    "font-medium text-tool-primary underline underline-offset-4 hover:no-underline";

  return (
    <div className="space-y-2">
      <p className="flex flex-wrap gap-x-3 gap-y-2">
        <span>{t("label")}</span>
        {ALTERNATIVES[step.type].map((item) => (
          <span key={item.name}>
            <a
              href={"path" in item ? mainSiteUrl(locale, item.path) : item.href}
              className={linkClass}
            >
              {item.name}
            </a>
            {item.country && ` (${countryName(item.country)})`}
          </span>
        ))}
      </p>
      {step.type === "mx_records" && (
        <p className="flex flex-wrap gap-x-6 gap-y-2">
          <a href={mainSiteUrl(locale, "/services/email")} className={linkClass}>
            {t("compareEmail")}
          </a>
          {step.details === "Google Workspace" && (
            <a
              href={mainSiteUrl(locale, "/guides/email/gmail-to-protonmail")}
              className={linkClass}
            >
              {t("gmailGuide")}
            </a>
          )}
        </p>
      )}
    </div>
  );
}
