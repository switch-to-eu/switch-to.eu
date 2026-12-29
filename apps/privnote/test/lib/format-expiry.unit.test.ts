import { describe, expect, it } from "vitest";
import { formatExpiry } from "@/lib/format-expiry";

const DATE = "2027-01-05T19:14:00.000Z";

describe("formatExpiry", () => {
  it("writes the day before the month, with a 24-hour clock", () => {
    expect(formatExpiry(DATE, "en", "Europe/Amsterdam")).toBe("5 January at 20:14");
    expect(formatExpiry(DATE, "nl", "Europe/Amsterdam")).toBe("5 januari om 20:14");
  });

  it("writes Portuguese months with a capital", () => {
    expect(formatExpiry(DATE, "pt", "Europe/Lisbon")).toBe("5 de Janeiro às 19:14");
  });
});
