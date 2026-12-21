import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "@switch-to-eu/i18n/messages/website/en.json";
import nl from "@switch-to-eu/i18n/messages/website/nl.json";
import { formatPrice, isFree, isPaid, type PriceTranslator } from "@/lib/pricing";
import type { Price } from "@/lib/content/types";

const translator = (locale: "en" | "nl", messages: typeof en) =>
  createTranslator({ locale, messages, namespace: "price" }) as unknown as PriceTranslator;

const tEn = translator("en", en);
const tNl = translator("nl", nl as typeof en);

// Intl puts a narrow no-break space in some formats. Compare on plain spaces.
const plain = (text: string) => text.replace(/\s/gu, " ");

describe("formatPrice", () => {
  const cases: Array<[Price, string, string]> = [
    [{ amount: 0 }, "Free", "Gratis"],
    [{ amount: 3.99, currency: "EUR", period: "month" }, "€3.99/month", "€3,99/maand"],
    [{ amount: 20, currency: "USD", per: "seat", period: "month" }, "$20/seat/month", "$20/gebruiker/maand"],
    [{ amount: 749, currency: "EUR", period: "once" }, "€749 one-time", "€749 eenmalig"],
    [{ amount: 1.5, currency: "EUR", period: "month", from: true }, "From €1.50/month", "Vanaf €1,50/maand"],
    [{ model: "custom" }, "Custom pricing", "Prijs op aanvraag"],
  ];

  it.each(cases)("formats %o", (price, inEnglish, inDutch) => {
    expect(plain(formatPrice(price, "en", tEn))).toBe(inEnglish);
    expect(plain(formatPrice(price, "nl", tNl))).toBe(inDutch);
  });

  it("puts the currency after the number where the locale does", () => {
    expect(plain(formatPrice({ amount: 3.99, currency: "EUR" }, "pt-PT", tEn))).toBe("3,99 €");
  });

  it("adds a note in brackets", () => {
    expect(formatPrice({ amount: 0 }, "en", tEn, "up to 10 GB")).toBe("Free (up to 10 GB)");
  });

  it("returns the note, or nothing, without a price", () => {
    expect(formatPrice(null, "en", tEn)).toBe("");
    expect(formatPrice(undefined, "en", tEn, "self-hosted")).toBe("self-hosted");
  });
});

describe("isFree / isPaid", () => {
  it("tells free, paid and unpriced apart", () => {
    expect(isFree({ amount: 0 })).toBe(true);
    expect(isPaid({ amount: 0 })).toBe(false);
    expect(isPaid({ amount: 4.99, currency: "EUR" })).toBe(true);
    expect(isFree({ model: "custom" })).toBe(false);
    expect(isPaid({ model: "custom" })).toBe(false);
    expect(isFree(null)).toBe(false);
  });
});
