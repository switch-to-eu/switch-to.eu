import { addDays } from "date-fns";
import { describe, expect, it } from "vitest";
import { MAX_DAYS_AHEAD, pickExpiryDays } from "@/lib/expiry";

const created = new Date(2027, 0, 10, 15, 30);
const daysAhead = (n: number) => addDays(new Date(2027, 0, 10), n);

describe("pickExpiryDays", () => {
  it.each([
    [0, 30],
    [1, 90],
    [60, 90],
    [61, 180],
    [150, 180],
    [151, 365],
    [MAX_DAYS_AHEAD, 365],
  ])("a last date %i days ahead gives %i days", (ahead, expected) => {
    expect(pickExpiryDays(created, [daysAhead(0), daysAhead(ahead)])).toBe(
      expected,
    );
  });

  it("copes with dates before the creation and with dates too far ahead", () => {
    expect(pickExpiryDays(created, [daysAhead(-5)])).toBe(30);
    expect(pickExpiryDays(created, [daysAhead(500)])).toBe(365);
  });
});
