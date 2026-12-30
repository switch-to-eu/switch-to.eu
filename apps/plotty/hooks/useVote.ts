import { useMutation } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { orpc } from "@/lib/rpc-client";
import { encryptData } from "@switch-to-eu/db/crypto";
import type { DecryptedPoll, EncryptedVoteData } from "@/lib/interfaces";
import { createSingleFlight } from "@/lib/single-flight";
import { isConflict } from "@/lib/rpc-errors";

interface UseVoteOptions {
  pollId: string;
  encryptionKey: string;
}

export function useVote({ pollId, encryptionKey }: UseVoteOptions) {
  const t = useTranslations("Toasts");
  const voteMutation = useMutation(orpc.poll.vote.mutationOptions());

  // Current user state - ID-based
  const [currentParticipantId, setCurrentParticipantId] = useState<string | null>(null);

  // Our last saved version. The live update that carries it arrives a moment later.
  const savedVersion = useRef(0);

  const [submitOnce] = useState(createSingleFlight);
  const storageKey = `poll-${pollId}-participant-id`;

  // Load the saved participant ID, and follow it: with the poll open in two tabs,
  // the second tab would otherwise add the same person again.
  useEffect(() => {
    const load = () => setCurrentParticipantId((id) => localStorage.getItem(storageKey) ?? id);
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [storageKey]);

  // Generate a cryptographically random ID for new participants
  const generateParticipantId = () => {
    return `participant_${crypto.randomUUID().replace(/-/g, "")}`;
  };

  /** Encrypt and send only this participant's data. Throws when the vote is not saved. */
  const submitVote = (poll: DecryptedPoll, vote: EncryptedVoteData) =>
    submitOnce(() => saveVote(poll, vote));

  const saveVote = async (poll: DecryptedPoll, vote: EncryptedVoteData) => {
    if (!vote.name.trim()) throw new Error("A vote needs a name");

    const participantId = currentParticipantId ?? generateParticipantId();
    const existing = poll.participants.find((p) => p.id === participantId);

    try {
      const encryptedVote = await encryptData(vote, encryptionKey);

      const saved = await voteMutation.mutateAsync({
        id: pollId,
        participantId,
        encryptedVote,
        expectedVersion: existing ? Math.max(existing.version, savedVersion.current) : undefined,
      });

      savedVersion.current = saved.version;
      setCurrentParticipantId(participantId);
      localStorage.setItem(storageKey, participantId);

      toast.success(t("voteSaved"));
    } catch (error) {
      toast.error(isConflict(error) ? t("voteConflict") : t("voteFailed"));
      throw error;
    }
  };

  return {
    submitVote,
    isLoading: voteMutation.isPending,
    currentParticipantId,
  };
}
