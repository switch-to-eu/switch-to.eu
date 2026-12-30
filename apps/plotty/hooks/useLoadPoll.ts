import { useState, useEffect } from "react";
import { rpc } from "@/lib/rpc-client";
import { decryptData } from "@switch-to-eu/db/crypto";
import { useFragment } from "@switch-to-eu/blocks/hooks/use-fragment";
import type {
  DecryptedPoll,
  EncryptedPollStructure,
  EncryptedVoteData,
  Participant,
} from "@/lib/interfaces";
import { getPollError, type PollError } from "@/lib/poll-error";
import { getErrorCode, useLive } from "@switch-to-eu/rpc/client";

/** A normal reconnect takes about 3 seconds. Only a longer gap is worth a message. */
const OFFLINE_DELAY_MS = 6000;

interface UseLoadPollReturn {
  /** Null while loading */
  poll: DecryptedPoll | null;
  error: PollError | null;
  /** The poll is on screen, but answers from others do not come in */
  isOffline: boolean;
  reconnect: () => void;
  encryptionKey: string;
  adminToken: string;
}

export function useLoadPoll({ pollId }: { pollId: string }): UseLoadPollReturn {
  const fragment = useFragment();
  const encryptionKey = fragment.params.key ?? "";
  const missingKey = fragment.ready && !encryptionKey;

  const [poll, setPoll] = useState<DecryptedPoll | null>(null);
  const [wrongKey, setWrongKey] = useState<string | null>(null);

  // Use SSE subscription for real-time updates
  const {
    data: subscriptionData,
    error: subscriptionError,
    status,
    reset,
  } = useLive({
    key: pollId,
    enabled: !!pollId,
    open: (options) => rpc.poll.subscribe({ id: pollId }, options),
  });

  const [isOffline, setIsOffline] = useState(false);
  const hasConnectionError = !!subscriptionError && status === "connecting";
  useEffect(() => {
    if (!hasConnectionError) return;
    const timer = setTimeout(() => setIsOffline(true), OFFLINE_DELAY_MS);
    return () => {
      clearTimeout(timer);
      setIsOffline(false);
    };
  }, [hasConnectionError]);

  // Load and decrypt poll data when subscription data changes
  useEffect(() => {
    if (!subscriptionData || !encryptionKey) return;
    let isStale = false;

    const loadPoll = async () => {
      const { poll: pollResponse, votes } = subscriptionData;

      try {
        // Phase 1: Decrypt poll structure
        const structure = await decryptData<EncryptedPollStructure>(
          pollResponse.encryptedData,
          encryptionKey,
        );

        // Phase 2: Decrypt each vote individually
        const participants: Participant[] = [];
        for (const vote of votes) {
          try {
            const { name, availability } = await decryptData<EncryptedVoteData>(
              vote.encryptedVote,
              encryptionKey,
            );
            participants.push({
              id: vote.participantId,
              version: vote.version,
              name,
              availability,
            });
          } catch {
            // Graceful degradation: skip votes that fail to decrypt
          }
        }

        if (isStale) return;
        setWrongKey(null);
        setPoll({
          ...structure,
          id: pollResponse.id,
          participants,
          createdAt: pollResponse.createdAt,
          expiresAt: pollResponse.expiresAt,
          version: pollResponse.version,
        });
      } catch {
        if (!isStale) setWrongKey(encryptionKey);
      }
    };

    void loadPoll();
    return () => {
      isStale = true;
    };
  }, [subscriptionData, encryptionKey]);

  const error = getPollError({
    hasPoll: poll !== null,
    hasBadKey: missingKey || (wrongKey !== null && wrongKey === encryptionKey),
    status,
    errorCode: getErrorCode(subscriptionError),
    isOffline,
  });

  return {
    poll,
    error,
    isOffline: isOffline || status === "error",
    reconnect: reset,
    encryptionKey,
    adminToken: fragment.params.token ?? "",
  };
}
