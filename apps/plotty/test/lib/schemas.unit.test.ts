import { addDays, startOfToday } from "date-fns";
import { describe, expect, it } from "vitest";
import { createPollSchema } from "@/lib/schemas";
import { MAX_DAYS_AHEAD } from "@/lib/expiry";

const messages = {
  required: "required",
  maxLength: "maxLength",
  arrayMinLength: "arrayMinLength",
  futureDate: "futureDate",
  tooFarAhead: "tooFarAhead",
  startTimeRequired: "startTimeRequired",
  termsRequired: "termsRequired",
};
const today = startOfToday();
const poll = {
  title: "Dinner",
  description: "",
  location: "",
  selectedDates: [today],
  enableTimeSelection: false,
  fixedDuration: 1,
  selectedStartTimes: [] as string[],
  acceptTerms: true,
};

function errors(
  data: Partial<typeof poll>,
  options?: Parameters<typeof createPollSchema>[1],
) {
  const result = createPollSchema(messages, options).safeParse({
    ...poll,
    ...data,
  });
  return result.success ? [] : result.error.issues.map((i) => i.message);
}

describe("createPollSchema", () => {
  it("refuses a past date, but keeps one that was already in the poll", () => {
    const past = addDays(today, -3);
    expect(errors({ selectedDates: [past, today] })).toEqual(["futureDate"]);
    expect(
      errors({ selectedDates: [past, today] }, { existingDates: [past] }),
    ).toEqual([]);
    expect(
      errors(
        { selectedDates: [past, addDays(today, -1)] },
        { existingDates: [past] },
      ),
    ).toEqual(["futureDate"]);
  });

  it("refuses a date that the longest expiry does not cover", () => {
    const last = addDays(today, MAX_DAYS_AHEAD);
    expect(errors({ selectedDates: [last] })).toEqual([]);
    expect(errors({ selectedDates: [addDays(last, 1)] })).toEqual([
      "tooFarAhead",
    ]);
  });

  it("needs a start time when set times are on", () => {
    expect(errors({ enableTimeSelection: true })).toEqual([
      "startTimeRequired",
    ]);
    expect(
      errors({
        enableTimeSelection: true,
        selectedStartTimes: ["12:20"],
        fixedDuration: 0.5,
      }),
    ).toEqual([]);
  });

  it("asks for the terms only when required", () => {
    expect(errors({ acceptTerms: false })).toEqual([]);
    expect(errors({ acceptTerms: false }, { requireTerms: true })).toEqual([
      "termsRequired",
    ]);
  });
});
