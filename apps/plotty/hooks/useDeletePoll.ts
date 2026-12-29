import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useRouter } from "@switch-to-eu/i18n/navigation";
import { api } from "@/lib/trpc-client";

interface UseDeletePollOptions {
  pollId: string;
  adminToken: string;
}

export function useDeletePoll({ pollId, adminToken }: UseDeletePollOptions) {
  const router = useRouter();
  const t = useTranslations("Toasts");
  const deletePollMutation = api.poll.delete.useMutation();

  const deletePoll = async () => {
    try {
      await deletePollMutation.mutateAsync({ id: pollId, adminToken });
      toast.success(t("pollDeleted"));
      router.push("/");
    } catch {
      toast.error(t("deleteFailed"));
    }
  };

  return {
    deletePoll,
    // Stays true after the delete, until the home page opens
    isDeleting: deletePollMutation.isPending || deletePollMutation.isSuccess,
  };
}
