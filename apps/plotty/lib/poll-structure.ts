import type { EncryptedPollStructure } from "@/lib/interfaces";
import type { PollFormData } from "@/lib/schemas";
import { toDateKey } from "@/lib/dates";

/** The part of the form that we encrypt and store. Used when you create and when you edit. */
export function toPollStructure(data: PollFormData): EncryptedPollStructure {
  return {
    title: data.title,
    description: data.description,
    location: data.location,
    dates: data.selectedDates.map(toDateKey).sort(),
    fixedDuration: data.fixedDuration,
    selectedStartTimes: data.selectedStartTimes,
    allowHourSelection: data.enableTimeSelection,
  };
}
