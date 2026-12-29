import { describe, expect, it } from "vitest";

import { createAnalysisTemplate, type AnalysisStep } from "@/lib/types";
import {
  combineOrigins,
  getOutcome,
  summarize,
  summaryCounts,
} from "@/lib/verdict";

const EU = { isEU: true, euFriendly: false };
const FRIENDLY = { isEU: false, euFriendly: true };
const NON_EU = { isEU: false, euFriendly: false };
const UNKNOWN = { isEU: null, euFriendly: null };

function scan(...results: Partial<AnalysisStep>[]): AnalysisStep[] {
  return createAnalysisTemplate().map((step, i) => ({
    ...step,
    status: "complete",
    ...results[i],
  }));
}

describe("getOutcome", () => {
  it("does not turn an unknown provider into non-EU", () => {
    expect(getOutcome(UNKNOWN)).toBe("unknown");
    expect(getOutcome({ ...UNKNOWN, reason: "failed" })).toBe("failed");
    expect(getOutcome({ ...UNKNOWN, reason: "none" })).toBe("none");
  });
});

describe("combineOrigins", () => {
  it("is non-EU when one service is, also next to Matomo", () => {
    expect(combineOrigins([FRIENDLY, NON_EU, EU])).toEqual(NON_EU);
  });
  it("is EU-friendly only when all services are EU or EU-friendly", () => {
    expect(combineOrigins([FRIENDLY, EU])).toEqual(FRIENDLY);
    expect(combineOrigins([FRIENDLY, UNKNOWN])).toEqual(UNKNOWN);
    expect(combineOrigins([EU, EU])).toEqual(EU);
  });
});

describe("summarize", () => {
  it("is all EU only when each check found an EU or EU-friendly provider", () => {
    expect(summarize(scan(EU, EU, FRIENDLY, EU, EU)).allEu).toBe(true);
    expect(
      summarize(scan(EU, EU, FRIENDLY, EU, { reason: "none" })).allEu,
    ).toBe(false);
    expect(summarize([]).allEu).toBe(false);
  });

  it("counts each outcome and leaves out the zeros", () => {
    const summary = summarize(
      scan(FRIENDLY, EU, {}, { reason: "failed" }, { reason: "none" }),
    );
    expect(summaryCounts(summary)).toEqual([
      { key: "eu", count: 2 },
      { key: "unknown", count: 1 },
      { key: "none", count: 1 },
      { key: "failed", count: 1 },
    ]);
  });

  it("does not count checks that still run", () => {
    expect(summarize(createAnalysisTemplate())).toMatchObject({
      done: 0,
      total: 5,
      unknown: 0,
    });
  });
});
