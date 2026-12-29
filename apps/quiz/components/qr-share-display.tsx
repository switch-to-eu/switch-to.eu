"use client";

import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { CopyButton } from "@components/copy-button";

interface QrShareDisplayProps {
  shareUrl: string;
}

export function QrShareDisplay({ shareUrl }: QrShareDisplayProps) {
  const t = useTranslations("quiz.lobby");

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <h2 className="font-heading text-2xl uppercase text-tool-primary">{t("scanToJoin")}</h2>
      <QRCodeSVG
        value={shareUrl}
        title={t("qrCode")}
        size={256}
        level="M"
        className="h-auto w-full max-w-64"
      />
      <CopyButton text={shareUrl} label={t("copyLink")} />
    </div>
  );
}
