"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Flame, KeyRound, Share2 } from "lucide-react";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import { useFragment } from "@switch-to-eu/blocks/hooks/use-fragment";
import { buildKeyLink } from "@switch-to-eu/blocks/lib/fragment";
import { CopyButton } from "@components/copy-button";
import { NoteCard, NoteScreen, Notice } from "@components/note-screen";
import { normalizeKey } from "@/lib/crypto";
import { useFormatExpiry } from "@/lib/use-format-expiry";

export default function SharePage() {
  const t = useTranslations("SharePage");
  const { ready, params } = useFragment();
  const formatExpiry = useFormatExpiry();
  const [openedAt] = useState(() => Date.now());

  if (!ready) return <NoteScreen title={t("title")} />;

  const createAnother = (
    <Button asChild variant="secondary">
      <Link href="/create">{t("createAnother")}</Link>
    </Button>
  );

  const key = normalizeKey(params.key);
  if (!key) {
    return (
      <NoteScreen title={t("noKeyTitle")} description={t("noKeyText")}>
        {createAnother}
      </NoteScreen>
    );
  }

  const expires = Date.parse(params.expires ?? "");
  if (expires <= openedAt) {
    return (
      <NoteScreen title={t("expiredTitle")} description={t("expiredText")}>
        {createAnother}
      </NoteScreen>
    );
  }

  // When this is missing from the address, warn: most notes are deleted after a read.
  const burn = params.burn !== "false";
  const expiryDate = params.expires && expires ? formatExpiry(params.expires) : null;
  const { origin, pathname } = window.location;
  const noteUrl = buildKeyLink(
    `${origin}${pathname.replace(/\/share\/?$/, "")}`,
    { key },
  );

  // Only the URL: it goes to the app that the sender picks, not to us.
  const handleShare = () => {
    navigator.share({ url: noteUrl }).catch(() => {
      // The sender closed the share menu. The copy button is still there.
    });
  };

  return (
    <NoteScreen
      title={t("title")}
      description={burn ? t("descriptionBurn") : t("descriptionKeep")}
    >
      <NoteCard className="space-y-6">
        <div className="space-y-2">
          <label htmlFor="note-link" className="block text-sm font-medium">
            {t("linkLabel")}
          </label>
          <Input
            id="note-link"
            readOnly
            value={noteUrl}
            className="font-mono"
            onClick={(event) => event.currentTarget.select()}
          />
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <CopyButton
              size="lg"
              className="flex-1"
              text={noteUrl}
              label={t("copyButton")}
              copiedLabel={t("copiedButton")}
              failedLabel={t("copyFailed")}
            />
            {"share" in navigator && (
              <Button
                type="button"
                size="lg"
                variant="secondary"
                className="flex-1"
                onClick={handleShare}
              >
                <Share2 />
                {t("shareButton")}
              </Button>
            )}
          </div>
        </div>

        {params.pw === "1" && (
          <Notice icon={<KeyRound />}>{t("passwordReminder")}</Notice>
        )}
        {burn && <Notice icon={<Flame />}>{t("burnWarning")}</Notice>}

        <div className="space-y-1 text-sm text-muted-foreground">
          {expiryDate && (
            <p>
              {burn
                ? t("expiresUnread", { date: expiryDate })
                : t("expires", { date: expiryDate })}
            </p>
          )}
          <p>{t("onlyHere")}</p>
        </div>
      </NoteCard>

      {createAnother}
    </NoteScreen>
  );
}
