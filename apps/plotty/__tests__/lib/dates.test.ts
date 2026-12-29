import { afterEach, describe, expect, it } from "vitest";
import { formatLongDate, parseDateKey, toDateKey } from "@/lib/dates";

const originalZone = process.env.TZ;
afterEach(() => {
  process.env.TZ = originalZone;
});

describe.each(["Europe/Amsterdam", "America/New_York", "Pacific/Auckland"])(
  "dates in %s",
  (zone) => {
    it("stores the day that was picked in the calendar", () => {
      process.env.TZ = zone;
      expect(toDateKey(new Date(2027, 0, 12))).toBe("2027-01-12");
      expect(toDateKey(new Date(2027, 6, 1))).toBe("2027-07-01");
    });

    it("shows the stored day, and keeps it when a poll is edited", () => {
      process.env.TZ = zone;
      expect(formatLongDate("2027-01-12", "en")).toMatch(/Tuesday.*12 January/);
      expect(toDateKey(parseDateKey("2027-01-12"))).toBe("2027-01-12");
    });
  },
);

it("formats in the language of the page", () => {
  expect(formatLongDate("2027-01-12", "nl")).toBe("dinsdag 12 januari");
  expect(formatLongDate("2027-01-12", "pt")).toContain("12 de Janeiro");
});
