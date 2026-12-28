import { describe, expect, it } from "vitest";
import { countryName } from "@/lib/country";

describe("countryName", () => {
  it.each([
    ["CH", "Switzerland", "Zwitserland", "Suíça"],
    ["EE", "Estonia", "Estland", "Estónia"],
    ["GB", "United Kingdom", "Verenigd Koninkrijk", "Reino Unido"],
  ])("%s", (code, en, nl, pt) => {
    expect(countryName(code, "en")).toBe(en);
    expect(countryName(code, "nl")).toBe(nl);
    expect(countryName(code, "pt")).toBe(pt);
  });

  it.each(["Germany", "XX", false, undefined])("rejects %s", (code) => {
    expect(() => countryName(code, "en")).toThrow(/not an ISO country code/);
  });
});
