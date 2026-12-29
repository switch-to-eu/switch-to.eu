import { differenceInCalendarDays } from "date-fns";

/**
 * How long a poll can stay online, counted from its creation. The server learns
 * only this step, never the dates of the poll: those are encrypted.
 */
export const EXPIRY_STEPS = [30, 90, 180, 365] as const;
export type ExpiryDays = (typeof EXPIRY_STEPS)[number];

const DAYS_AFTER_LAST_DATE = 30;

/** The last date you can add is this many days after the creation of the poll. */
export const MAX_DAYS_AHEAD = 365 - DAYS_AFTER_LAST_DATE;

/** The smallest step that covers the last date plus 30 days. */
export function pickExpiryDays(createdAt: Date, dates: Date[]): ExpiryDays {
  const needed =
    Math.max(0, ...dates.map((d) => differenceInCalendarDays(d, createdAt))) +
    DAYS_AFTER_LAST_DATE;
  return EXPIRY_STEPS.find((step) => step >= needed) ?? 365;
}
