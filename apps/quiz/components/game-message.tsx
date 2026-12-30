"use client";

import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";

interface GameMessageProps {
  title: string;
  children?: React.ReactNode;
}

/** A screen with one message, for example "Quiz not found". */
export function GameMessage({ title, children }: GameMessageProps) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-10 text-center sm:py-16">
      <h1 className="font-heading text-4xl uppercase text-tool-primary text-balance">{title}</h1>
      {children}
    </div>
  );
}

export function ErrorMessage({
  reason,
}: {
  reason: "missingKey" | "notFound" | "decryption" | "hostLink" | "accessDenied";
}) {
  const t = useTranslations("ErrorStates");

  return (
    <GameMessage title={t(`${reason}.title`)}>
      <p>{t(`${reason}.message`)}</p>
      <Button asChild className="mt-2">
        <Link href="/">{t("returnHome")}</Link>
      </Button>
    </GameMessage>
  );
}

export function Loading() {
  const t = useTranslations("ErrorStates");

  return (
    <div role="status" className="py-20 text-center">
      <Loader2 className="mx-auto h-8 w-8 animate-spin text-tool-primary" aria-hidden="true" />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}

/** Appears after two seconds, because most breaks are shorter. */
export function ReconnectingNotice() {
  const t = useTranslations("ErrorStates");

  return (
    <p
      role="status"
      className="mb-4 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-center text-sm text-warning animate-in fade-in delay-2000 fill-mode-backwards"
    >
      {t("reconnecting")}
    </p>
  );
}
