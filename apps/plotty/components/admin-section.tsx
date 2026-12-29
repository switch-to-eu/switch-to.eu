"use client";

import { useRef, useState } from "react";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@switch-to-eu/ui/components/alert-dialog";
import { Button, buttonVariants } from "@switch-to-eu/ui/components/button";
import {
  SectionCard,
  SectionContent,
  SectionHeader,
} from "@switch-to-eu/blocks/components/section-card";
import { buildKeyLink } from "@switch-to-eu/blocks/lib/fragment";
import { CopyLink } from "@components/copy-link";
import { PollForm } from "@components/poll-form";
import type { DecryptedPoll } from "@/lib/interfaces";
import type { PollFormData } from "@/lib/schemas";
import { formatDate, parseDateKey } from "@/lib/dates";

interface AdminSectionProps {
  poll: DecryptedPoll;
  adminToken: string;
  encryptionKey: string;
  /** Must reject when the change is not saved, so the form stays open */
  // eslint-disable-next-line no-unused-vars
  onUpdatePoll: (original: DecryptedPoll, data: PollFormData) => Promise<void>;
  onDeletePoll: () => Promise<void>;
  isUpdating: boolean;
}

export function AdminSection({
  poll,
  adminToken,
  encryptionKey,
  onUpdatePoll,
  onDeletePoll,
  isUpdating,
}: AdminSectionProps) {
  const t = useTranslations("AdminSection");
  const locale = useLocale();
  // The poll as it was when editing started, to notice changes by another admin
  const [original, setOriginal] = useState<DecryptedPoll | null>(null);
  const editButton = useRef<HTMLButtonElement>(null);

  const pollUrl = `${window.location.origin}/${locale}/poll/${poll.id}`;
  const participantLink = buildKeyLink(pollUrl, { key: encryptionKey });
  const adminLink = buildKeyLink(`${pollUrl}/admin`, {
    key: encryptionKey,
    token: adminToken,
  });

  const closeForm = () => {
    setOriginal(null);
    editButton.current?.focus();
  };

  const handleEditSubmit = async (data: PollFormData) => {
    if (!original) return;
    try {
      await onUpdatePoll(original, data);
      closeForm();
    } catch {
      // useUpdatePoll shows the error, and the form keeps the changes
    }
  };

  return (
    <>
      <SectionCard>
        <SectionHeader title={t("title")} />
        <SectionContent className="space-y-6">
          <CopyLink
            label={t("pollLink.label")}
            description={t("pollLink.description")}
            url={participantLink}
            buttonText={t("pollLink.copy")}
          />

          <div className="rounded-2xl bg-tool-surface/20 p-4 sm:p-5">
            <CopyLink
              label={t("adminLink.label")}
              description={t("adminLink.description")}
              url={adminLink}
              buttonText={t("adminLink.copy")}
              variant="secondary"
            />
          </div>

          <p className="text-sm">
            {t("expires", {
              date: formatDate(new Date(poll.expiresAt), locale, {
                dateStyle: "long",
              }),
            })}
          </p>

          <div className="flex flex-wrap gap-3 border-t border-black/10 pt-5">
            <Button
              ref={editButton}
              variant="secondary"
              onClick={() => setOriginal((current) => current ?? poll)}
            >
              <Pencil />
              {t("edit")}
            </Button>
            <Button variant="secondary" asChild>
              <a href={participantLink} target="_blank" rel="noreferrer">
                <ExternalLink />
                {t("viewAsGuest")}
              </a>
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  className="text-destructive sm:ml-auto"
                >
                  <Trash2 />
                  {t("delete")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="rounded-3xl bg-card">
                <AlertDialogHeader className="text-left">
                  <AlertDialogTitle className="font-heading text-2xl break-words text-tool-primary uppercase">
                    {t("deleteDialog.title", { title: poll.title })}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {t("deleteDialog.description", {
                      count: poll.participants.length,
                    })}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>
                    {t("deleteDialog.cancel")}
                  </AlertDialogCancel>
                  <AlertDialogAction
                    className={buttonVariants({ variant: "destructive" })}
                    onClick={() => void onDeletePoll()}
                  >
                    {t("delete")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </SectionContent>
      </SectionCard>

      {original && (
        <PollForm
          title={t("editTitle")}
          onSubmit={handleEditSubmit}
          onCancel={closeForm}
          isLoading={isUpdating}
          createdAt={new Date(original.createdAt)}
          initialData={{
            title: original.title,
            description: original.description ?? "",
            location: original.location ?? "",
            selectedDates: original.dates.map(parseDateKey),
            enableTimeSelection: original.allowHourSelection ?? false,
            fixedDuration: original.fixedDuration ?? 1,
            selectedStartTimes: original.selectedStartTimes ?? [],
          }}
        />
      )}
    </>
  );
}
