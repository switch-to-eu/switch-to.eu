"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
import { buildKeyLink } from "@switch-to-eu/blocks/lib/fragment";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";

interface SharePanelProps {
  encryptionKey: string;
  adminToken: string;
}

/** The two links of a list: one to share, and one that the owner keeps. */
export function SharePanel({ encryptionKey, adminToken }: SharePanelProps) {
  const t = useTranslations("ListPage.share");
  const adminUrl = `${window.location.origin}${window.location.pathname}`;

  return (
    <div className="space-y-5 p-5">
      <h2 className="font-heading text-2xl uppercase text-tool-primary">{t("title")}</h2>
      <CopyLink
        label={t("guestLink")}
        hint={t("guestHint")}
        copyLabel={t("copyGuest")}
        url={buildKeyLink(adminUrl.replace(/\/admin\/?$/, ""), { key: encryptionKey })}
        variant="default"
      />
      <CopyLink
        label={t("adminLink")}
        hint={t("adminHint")}
        copyLabel={t("copyAdmin")}
        url={buildKeyLink(adminUrl, { key: encryptionKey, token: adminToken })}
        variant="outline"
      />
    </div>
  );
}

function CopyLink({
  label,
  hint,
  copyLabel,
  url,
  variant,
}: {
  label: string;
  hint: string;
  copyLabel: string;
  url: string;
  variant: "default" | "outline";
}) {
  const t = useTranslations("ListPage.share");
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <div className="flex flex-col items-start gap-x-6 gap-y-3 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="min-w-0 flex-1">
        <h3 className="font-sans text-sm font-semibold">{label}</h3>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      <Button variant={variant} onClick={handleCopy}>
        {status === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {status === "copied" ? t("copied") : copyLabel}
      </Button>
      <span role="status" className="sr-only">
        {status === "copied" && t("copied")}
      </span>
      {status === "failed" && (
        <div role="alert" className="w-full basis-full">
          <p className="mb-2 text-sm text-destructive">{t("copyFailed")}</p>
          <Input
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
            aria-label={label}
          />
        </div>
      )}
    </div>
  );
}
