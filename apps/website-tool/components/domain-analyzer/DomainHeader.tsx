import { useTranslations } from "next-intl";
import { CircleCheck, CircleMinus, CircleX, TriangleAlert } from "lucide-react";

import { Banner } from "@switch-to-eu/blocks/components/banner";
import { cn } from "@switch-to-eu/ui/lib/utils";

import { summaryCounts, type ScanSummary } from "@/lib/verdict";
import { DomainForm } from "./DomainForm";

const COUNT_STYLES = {
  eu: { icon: CircleCheck, className: "bg-brand-sage text-brand-green" },
  nonEu: { icon: CircleX, className: "bg-brand-red text-white" },
  unknown: { icon: CircleMinus, className: "bg-white/10 text-white" },
  none: { icon: CircleMinus, className: "bg-white/10 text-white" },
  failed: { icon: TriangleAlert, className: "bg-white/10 text-white" },
} as const;

interface DomainHeaderProps {
  domain: string;
  /** Null when there is no scan to show */
  summary: ScanSummary | null;
  /** The counts show only then. One check does not say much about a site. */
  done: boolean;
}

export function DomainHeader({ domain, summary, done }: DomainHeaderProps) {
  const t = useTranslations("domainAnalyzer");

  return (
    <Banner
      color="bg-tool-primary"
      className="[--panel-y:1.75rem] md:[--panel-y:2.5rem]"
    >
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[1fr_22rem] lg:items-end">
        <div className="min-w-0">
          <h1 className="font-heading text-3xl uppercase leading-none wrap-anywhere text-brand-yellow sm:text-4xl md:text-5xl">
            {domain}
          </h1>
          {summary && !done && (
            <p className="mt-4 text-white tabular-nums">
              {t("progress", { done: summary.done, total: summary.total })}
            </p>
          )}
          {summary && done && (
            <>
              <ul className="mt-4 flex flex-wrap gap-2">
                {summaryCounts(summary).map(({ key, count }) => {
                  const { icon: Icon, className } = COUNT_STYLES[key];
                  return (
                    <li
                      key={key}
                      className={cn(
                        "flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium",
                        className,
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      {t(`summary.${key}`, { count })}
                    </li>
                  );
                })}
              </ul>
              {summary.allEu && (
                <p className="mt-4 text-white">
                  {t("allEu", { total: summary.total })}
                </p>
              )}
            </>
          )}
        </div>
        <DomainForm compact />
      </div>
    </Banner>
  );
}
