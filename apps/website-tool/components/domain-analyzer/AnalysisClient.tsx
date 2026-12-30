"use client";

import { useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, RotateCw, Share2 } from "lucide-react";

import { Container } from "@switch-to-eu/blocks/components/container";
import { Button } from "@switch-to-eu/ui/components/button";

import { api } from "@/lib/trpc-client";
import {
  createAnalysisTemplate,
  type AnalysisStep,
  type DomainScan,
} from "@/lib/types";
import { summarize, summaryCounts } from "@/lib/verdict";
import { DomainHeader } from "./DomainHeader";
import { StepRow } from "./StepRow";

type Phase = "scanning" | "done" | "not-found" | "error";

function useDomainAnalysis(domain: string, initialScan: DomainScan | null) {
  const [steps, setSteps] = useState<AnalysisStep[]>(
    initialScan?.steps ?? createAnalysisTemplate,
  );
  const [scannedAt, setScannedAt] = useState(initialScan?.scannedAt ?? null);
  const [phase, setPhase] = useState<Phase>(initialScan ? "done" : "scanning");

  // onData/onError callbacks fire per SSE event — no useEffect race conditions
  api.domain.analyze.useSubscription(
    { domain },
    {
      enabled: phase === "scanning",
      onData(data) {
        setSteps(data.steps);
        setScannedAt(data.scannedAt);
        if (data.scannedAt) setPhase("done");
      },
      onError(error) {
        setPhase(error.data?.code === "NOT_FOUND" ? "not-found" : "error");
      },
    },
  );

  const rescan = () => {
    setSteps(createAnalysisTemplate());
    setScannedAt(null);
    setPhase("scanning");
  };

  return { steps, scannedAt, phase, rescan };
}

interface AnalysisClientProps {
  domain: string;
  initialScan: DomainScan | null;
}

export function AnalysisClient({ domain, initialScan }: AnalysisClientProps) {
  const { steps, scannedAt, phase, rescan } = useDomainAnalysis(
    domain,
    initialScan,
  );
  const t = useTranslations("domainAnalyzer");

  const done = phase === "done";
  const hasSteps = done || phase === "scanning";
  const summary = summarize(steps);
  const announcement = done
    ? summaryCounts(summary)
        .map(({ key, count }) => t(`summary.${key}`, { count }))
        .join(", ")
    : t("progress", { done: summary.done, total: summary.total });

  return (
    <>
      <Container noPaddingMobile>
        <DomainHeader
          domain={domain}
          summary={hasSteps ? summary : null}
          done={done}
        />
      </Container>

      <Container>
        <p role="status" className="sr-only">
          {hasSteps && announcement}
        </p>

        {phase === "error" && (
          <Message
            title={t("error.title")}
            text={t("error.message", { domain })}
          >
            <Button onClick={rescan}>{t("error.tryAgain")}</Button>
          </Message>
        )}

        {phase === "not-found" && (
          <Message
            title={t("notFound.title")}
            text={t("notFound.message", { domain })}
          />
        )}

        {hasSteps && (
          <>
            {/* Has the same height during a scan, so the results do not move */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <p className="min-h-5 text-sm max-sm:w-full">
                {scannedAt && <ScanDate value={scannedAt} />}
              </p>
              <div className="flex flex-wrap gap-2">
                <ShareButton domain={domain} disabled={!done} />
                <Button variant="secondary" onClick={rescan} disabled={!done}>
                  <RotateCw aria-hidden="true" />
                  {t("buttons.rescan")}
                </Button>
              </div>
            </div>
            <ul className="divide-y divide-black/10 rounded-3xl border border-black/10 bg-white px-5 sm:px-8">
              {steps.map((step) => (
                <StepRow key={step.type} step={step} onRetry={rescan} />
              ))}
            </ul>
            <div className="mt-6 max-w-prose space-y-2 text-sm leading-relaxed">
              <p>{t("legend")}</p>
              <p>{t("limits")}</p>
            </div>
          </>
        )}
      </Container>
    </>
  );
}

function Message({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-4 rounded-3xl border border-black/10 bg-white p-6 sm:p-8"
    >
      <h2 className="font-heading text-2xl uppercase text-tool-primary">
        {title}
      </h2>
      <p className="max-w-prose wrap-anywhere">{text}</p>
      {children}
    </div>
  );
}

const DATE_LOCALES: Record<string, string> = { en: "en-GB", pt: "pt-PT" };

const subscribeToNothing = () => () => {};

/** Date in the time zone of the visitor, so only the browser can write it. */
function ScanDate({ value }: { value: string }) {
  const t = useTranslations("domainAnalyzer");
  const locale = useLocale();
  const inBrowser = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  if (!inBrowser) return null;

  const date = new Date(value).toLocaleString(DATE_LOCALES[locale] ?? locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return <time dateTime={value}>{t("scannedAt", { date })}</time>;
}

function ShareButton({
  domain,
  disabled,
}: {
  domain: string;
  disabled: boolean;
}) {
  const t = useTranslations("domainAnalyzer");
  const [result, setResult] = useState<"shared" | "shareFailed" | null>(null);

  const share = async () => {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: t("metadata.title", { domain }),
          text: t("metadata.description", { domain }),
          url,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setResult("shared");
      setTimeout(() => setResult(null), 2000);
    } catch {
      setResult("shareFailed");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        variant="secondary"
        onClick={() => void share()}
        disabled={disabled}
      >
        {result === "shared" ? (
          <Check aria-hidden="true" />
        ) : (
          <Share2 aria-hidden="true" />
        )}
        {t(result === "shared" ? "buttons.shared" : "buttons.share")}
      </Button>
      <p
        role="status"
        className={result === "shareFailed" ? "order-first text-sm" : "sr-only"}
      >
        {result && t(`buttons.${result}`)}
      </p>
    </div>
  );
}
