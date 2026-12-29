import { describe, it, expect } from "vitest";
import { formatExpiry } from "@/lib/format-expiry";
import { createListSchema } from "@/lib/schemas";

describe("formatExpiry", () => {
  const expiresAt = "2027-01-28T02:30:00.000Z";

  it("uses the time zone of the reader", () => {
    expect(formatExpiry(expiresAt, "en", "Europe/Amsterdam")).toMatch(/^28 January 2027.*03:30$/);
    expect(formatExpiry(expiresAt, "en", "America/New_York")).toMatch(/^27 January 2027.*21:30$/);
  });

  it("uses the language of the page", () => {
    expect(formatExpiry(expiresAt, "nl", "Europe/Amsterdam")).toContain("28 januari 2027");
    expect(formatExpiry(expiresAt, "pt", "Europe/Lisbon")).toContain("28 de Janeiro de 2027");
  });
});

describe("createListSchema", () => {
  it("refuses a title of only spaces", () => {
    const schema = createListSchema({ required: "required", maxLength: "", min: "", max: "" });
    const input = { title: "   ", preset: "plain", expirationDays: 30 };
    expect(schema.safeParse(input).success).toBe(false);
    expect(schema.safeParse({ ...input, title: " BBQ " }).data?.title).toBe("BBQ");
  });
});
