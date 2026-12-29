import { describe, expect, it } from "vitest";
import { suggestLocale } from "@/lib/locale-suggestion";

const locales = ["en", "nl", "pt"] as const;

function suggest(
  browserLanguages: string[],
  current: (typeof locales)[number] = "en",
  available: readonly (typeof locales)[number][] = locales,
) {
  return suggestLocale({
    browserLanguages,
    current,
    locales,
    available,
  });
}

describe("suggestLocale", () => {
  it.each([
    ["nl", "nl"],
    ["nl-BE", "nl"],
    ["NL-be", "nl"],
    ["pt-BR", "pt"],
    ["pt-PT", "pt"],
  ])("suggests a locale for %s on an English page", (tag, expected) => {
    expect(suggest([tag])).toBe(expected);
  });

  it("suggests English for en-GB on a Dutch page", () => {
    expect(suggest(["en-GB"], "nl")).toBe("en");
  });

  it("stops at the language of the page", () => {
    expect(suggest(["en-GB", "nl"])).toBeNull();
  });

  it("skips a language that the site does not have", () => {
    expect(suggest(["fr-FR", "nl"])).toBe("nl");
    expect(suggest(["de", "fr"])).toBeNull();
  });

  it("does not match a three-letter tag on its first two letters", () => {
    expect(suggest(["enm"], "nl")).toBeNull();
    expect(suggest(["nld-x"], "en")).toBeNull();
    expect(suggest(["ptx"])).toBeNull();
  });

  it("ignores bad tags and an empty list", () => {
    expect(suggest(["", "*", "not_a_tag", "nl"])).toBe("nl");
    expect(suggest([])).toBeNull();
  });

  it("goes to the next language when the page is not in the first", () => {
    expect(suggest(["pt-PT", "nl"], "en", ["en", "nl"])).toBe("nl");
    expect(suggest(["pt-PT"], "en", ["en", "nl"])).toBeNull();
  });

  it("works for a new locale and prefers the exact tag", () => {
    const future = ["en", "pt", "pt-BR", "fr"];
    const options = { current: "en", locales: future, available: future };
    expect(suggestLocale({ ...options, browserLanguages: ["fr-CA"] })).toBe("fr");
    expect(suggestLocale({ ...options, browserLanguages: ["pt-BR"] })).toBe("pt-BR");
    expect(suggestLocale({ ...options, browserLanguages: ["pt-PT"] })).toBe("pt");
  });
});
