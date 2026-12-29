"use client";

import { useParams } from "next/navigation";

import { AdminSection } from "@components/admin-section";
import { AvailabilityGrid } from "@components/availability-grid";
import { PollError } from "@components/error-states";
import { OfflineNotice } from "@components/offline-notice";
import { BestTimeHighlight, PollInfo } from "@components/poll-header";
import { PollLoading } from "@components/poll-loading";
import { PollPage } from "@components/poll-page";
import { useDeletePoll } from "@hooks/useDeletePoll";
import { useLoadPoll } from "@hooks/useLoadPoll";
import { useUpdatePoll } from "@hooks/useUpdatePoll";
import { useVerifyAdmin } from "@hooks/useVerifyAdmin";
import { useVote } from "@hooks/useVote";

export default function AdminPage() {
  const { id: pollId } = useParams<{ id: string }>();
  const { poll, error, encryptionKey, adminToken, isOffline, reconnect } =
    useLoadPoll({ pollId });
  const { isChecking, isRefused } = useVerifyAdmin(pollId, adminToken);

  const {
    submitVote,
    isLoading: isVoting,
    currentParticipantId,
  } = useVote({ pollId, encryptionKey });
  const { updatePoll, isLoading: isUpdating } = useUpdatePoll({
    pollId,
    adminToken,
    encryptionKey,
  });
  const { deletePoll, isDeleting } = useDeletePoll({ pollId, adminToken });

  // Our own delete also ends the live updates: wait for the home page then
  if (error && isDeleting) return <PollLoading />;
  if (error) return <PollError type={error} />;
  if (!poll || isChecking) return <PollLoading />;
  if (isRefused) return <PollError type="adminRefused" />;

  return (
    <PollPage>
      {isOffline && <OfflineNotice onRetry={reconnect} />}
      <PollInfo poll={poll} />
      <BestTimeHighlight poll={poll} />
      <AdminSection
        poll={poll}
        adminToken={adminToken}
        encryptionKey={encryptionKey}
        onUpdatePoll={updatePoll}
        onDeletePoll={deletePoll}
        isUpdating={isUpdating}
      />
      <AvailabilityGrid
        poll={poll}
        currentParticipantId={currentParticipantId}
        isSaving={isVoting}
        onSave={(name, availability) =>
          submitVote(poll, { name, availability })
        }
      />
    </PollPage>
  );
}
