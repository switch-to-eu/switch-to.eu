"use client";

import { useTranslations } from "next-intl";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";

interface PollErrorProps {
  type: "incompleteLink" | "notFound" | "adminRefused" | "failed";
}

export function PollError({ type }: PollErrorProps) {
  const t = useTranslations("ErrorStates");

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 px-6 py-20 text-center">
      <h1 className="font-heading text-4xl text-balance text-tool-primary uppercase sm:text-5xl">
        {t(`${type}.title`)}
      </h1>
      <p>{t(`${type}.message`)}</p>
      {type === "failed" ? (
        <Button className="mt-2" onClick={() => window.location.reload()}>
          {t("tryAgain")}
        </Button>
      ) : (
        <Button asChild className="mt-2">
          <Link href="/">{t("home")}</Link>
        </Button>
      )}
    </div>
  );
}
