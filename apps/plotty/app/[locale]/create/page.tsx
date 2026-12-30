"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useRouter } from "@switch-to-eu/i18n/navigation";
import { buildKeyLink } from "@switch-to-eu/blocks/lib/fragment";
import { generateEncryptionKey, encryptData } from "@switch-to-eu/db/crypto";
import { PollForm } from "@components/poll-form";
import { PollPage } from "@components/poll-page";
import { pickExpiryDays } from "@/lib/expiry";
import { toPollStructure } from "@/lib/poll-structure";
import type { PollFormData } from "@/lib/schemas";
import { orpc } from "@/lib/rpc-client";

export default function CreatePoll() {
  const router = useRouter();
  const t = useTranslations("CreatePage");
  const [isLoading, setIsLoading] = useState(false);
  const createPollMutation = useMutation(orpc.poll.create.mutationOptions());

  const handlePollSubmit = async (formData: PollFormData) => {
    setIsLoading(true);

    try {
      const encryptionKey = await generateEncryptionKey();
      const { poll, adminToken } = await createPollMutation.mutateAsync({
        encryptedData: await encryptData(toPollStructure(formData), encryptionKey),
        expiryDays: pickExpiryDays(new Date(), formData.selectedDates),
      });

      router.push(
        buildKeyLink(`/poll/${poll.id}/admin`, {
          key: encryptionKey,
          token: adminToken,
        }),
      );
    } catch {
      toast.error(t("errorMessage"));
      setIsLoading(false);
    }
  };

  return (
    <PollPage>
      <h1 className="px-6 pt-6 font-heading text-4xl text-tool-primary uppercase sm:px-0 sm:pt-0 sm:text-5xl">
        {t("title")}
      </h1>
      <PollForm onSubmit={handlePollSubmit} isLoading={isLoading} />
    </PollPage>
  );
}
