import { z } from "zod";
import { differenceInCalendarDays, startOfToday } from "date-fns";
import { toDateKey } from "@/lib/dates";
import { MAX_DAYS_AHEAD } from "@/lib/expiry";

export type ValidationMessages = {
  required: string;
  maxLength: string;
  arrayMinLength: string;
  futureDate: string;
  tooFarAhead: string;
  startTimeRequired: string;
  termsRequired: string;
};

interface PollSchemaOptions {
  /** Dates that are already in the poll. They stay valid when they are in the past. */
  existingDates?: Date[];
  /** Creation of the poll. The expiry counts from here. Defaults to now. */
  createdAt?: Date;
  requireTerms?: boolean;
}

export const createPollSchema = (
  v: ValidationMessages,
  {
    existingDates = [],
    createdAt = new Date(),
    requireTerms = false,
  }: PollSchemaOptions = {},
) => {
  const existing = new Set(existingDates.map(toDateKey));
  const newDates = (dates: Date[]) =>
    dates.filter((date) => !existing.has(toDateKey(date)));

  return z
    .object({
      title: z.string().trim().min(1, v.required).max(100, v.maxLength),
      description: z.string().max(500, v.maxLength),
      location: z.string().max(100, v.maxLength),
      selectedDates: z
        .array(z.date())
        .min(1, v.arrayMinLength)
        .refine(
          (dates) => newDates(dates).every((date) => date >= startOfToday()),
          v.futureDate,
        )
        .refine(
          (dates) =>
            newDates(dates).every(
              (date) =>
                differenceInCalendarDays(date, createdAt) <= MAX_DAYS_AHEAD,
            ),
          v.tooFarAhead,
        ),
      enableTimeSelection: z.boolean(),
      // Hours, for every start time
      fixedDuration: z.number().min(0.5).max(8),
      // "09:00"
      selectedStartTimes: z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)),
      acceptTerms: z
        .boolean()
        .refine((accepted) => accepted || !requireTerms, v.termsRequired),
    })
    .superRefine((data, ctx) => {
      if (data.enableTimeSelection && data.selectedStartTimes.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["selectedStartTimes"],
          message: v.startTimeRequired,
        });
      }
    });
};

export type PollFormData = z.infer<ReturnType<typeof createPollSchema>>;
