import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { orpc } from "@/lib/rpc-client";
import { encryptData } from "@switch-to-eu/db/crypto";
import type { DecryptedPoll } from "@/lib/interfaces";
import type { PollFormData } from "@/lib/schemas";
import { pickExpiryDays } from "@/lib/expiry";
import { toPollStructure } from "@/lib/poll-structure";
import { isConflict } from "@/lib/rpc-errors";

interface UseUpdatePollOptions {
  pollId: string;
  adminToken: string;
  encryptionKey: string;
}

export function useUpdatePoll({ pollId, adminToken, encryptionKey }: UseUpdatePollOptions) {
  const t = useTranslations("Toasts");
  const updatePollMutation = useMutation(orpc.poll.update.mutationOptions());

  /** `poll` is the poll as it was when editing started. Throws when the change is not saved. */
  const updatePoll = async (poll: DecryptedPoll, formData: PollFormData) => {
    try {
      const encryptedData = await encryptData(toPollStructure(formData), encryptionKey);

      await updatePollMutation.mutateAsync({
        id: pollId,
        adminToken,
        encryptedData,
        expectedVersion: poll.version,
        expiryDays: pickExpiryDays(new Date(poll.createdAt), formData.selectedDates),
      });

      toast.success(t("pollUpdated"));
    } catch (error) {
      toast.error(isConflict(error) ? t("updateConflict") : t("updateFailed"));
      throw error;
    }
  };

  return {
    updatePoll,
    isLoading: updatePollMutation.isPending,
  };
}
