import type { Availability, DecryptedPoll } from "@/lib/interfaces";

/** One option in a poll: a whole day, or a start time on a day. */
export interface PollSlot {
  /** The key of this option in a vote: "2027-01-12" or "2027-01-12T09:00" */
  id: string;
  date: string;
  startTime?: string;
}

export type Answer = "yes" | "no" | "unanswered";

type PollOptions = Pick<
  DecryptedPoll,
  "dates" | "allowHourSelection" | "selectedStartTimes" | "fixedDuration"
>;

/**
 * Older polls can have time slots on without a single time. They count as polls
 * with whole days, or there would be nothing to vote on.
 */
export function isTimedPoll(poll: PollOptions): boolean {
  return Boolean(
    poll.allowHourSelection &&
      poll.fixedDuration &&
      poll.selectedStartTimes?.length,
  );
}

export function getPollSlots(poll: PollOptions): PollSlot[] {
  if (!isTimedPoll(poll)) return poll.dates.map((date) => ({ id: date, date }));

  return poll.dates.flatMap((date) =>
    poll.selectedStartTimes!.map((startTime) => ({
      id: `${date}T${startTime}`,
      date,
      startTime,
    })),
  );
}

export function getAnswer(availability: Availability, slotId: string): Answer {
  const value = availability[slotId];
  if (value === undefined) return "unanswered";
  return value ? "yes" : "no";
}

export function countYes(
  participants: { availability: Availability }[],
  slotId: string,
): number {
  return participants.filter((p) => getAnswer(p.availability, slotId) === "yes")
    .length;
}

/** All options with the most votes. Empty while nobody can make any option. */
export function getBestSlots(poll: DecryptedPoll): {
  slots: PollSlot[];
  count: number;
} {
  const counted = getPollSlots(poll).map((slot) => ({
    slot,
    count: countYes(poll.participants, slot.id),
  }));
  const count = Math.max(0, ...counted.map((c) => c.count));
  return {
    count,
    slots:
      count === 0
        ? []
        : counted.filter((c) => c.count === count).map((c) => c.slot),
  };
}
