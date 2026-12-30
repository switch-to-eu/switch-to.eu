"use client";

import { useParams } from "next/navigation";

import { AvailabilityGrid } from "@components/availability-grid";
import { PollError } from "@components/error-states";
import { OfflineNotice } from "@components/offline-notice";
import { BestTimeHighlight, PollInfo } from "@components/poll-header";
import { PollLoading } from "@components/poll-loading";
import { PollPage } from "@components/poll-page";
import { useLoadPoll } from "@hooks/useLoadPoll";
import { useVote } from "@hooks/useVote";

export default function VotePage() {
  const { id: pollId } = useParams<{ id: string }>();
  const { poll, error, encryptionKey, isOffline, reconnect } =
    useLoadPoll({ pollId });
  const {
    submitVote,
    isLoading: isVoting,
    currentParticipantId,
  } = useVote({ pollId, encryptionKey });

  if (error) return <PollError type={error} />;
  if (!poll) return <PollLoading />;

  return (
    <PollPage>
      {isOffline && <OfflineNotice onRetry={reconnect} />}
      <PollInfo poll={poll} />
      <AvailabilityGrid
        poll={poll}
        currentParticipantId={currentParticipantId}
        isSaving={isVoting}
        onSave={(name, availability) =>
          submitVote(poll, { name, availability })
        }
      />
      <BestTimeHighlight poll={poll} />
    </PollPage>
  );
}
