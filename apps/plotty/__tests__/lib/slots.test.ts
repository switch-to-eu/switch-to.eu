import { describe, expect, it } from "vitest";
import type { Availability, DecryptedPoll } from "@/lib/interfaces";
import { getAnswer, getBestSlots, getPollSlots } from "@/lib/slots";
import { formatTimeSlotRange } from "@/lib/time-utils";

function poll(
  votes: Availability[],
  structure: Partial<DecryptedPoll> = {},
): DecryptedPoll {
  return {
    id: "p",
    title: "t",
    dates: ["2027-01-12", "2027-01-13"],
    participants: votes.map((availability, i) => ({
      id: String(i),
      name: String(i),
      version: 1,
      availability,
    })),
    createdAt: "",
    expiresAt: "",
    version: 1,
    ...structure,
  };
}

describe("slots", () => {
  it("combines dates and start times", () => {
    const timed = poll([], {
      allowHourSelection: true,
      fixedDuration: 1,
      selectedStartTimes: ["09:00", "14:30"],
    });
    expect(getPollSlots(timed).map((s) => s.id)).toEqual([
      "2027-01-12T09:00",
      "2027-01-12T14:30",
      "2027-01-13T09:00",
      "2027-01-13T14:30",
    ]);
  });

  it("offers whole days for an old poll with time slots on but no times", () => {
    const old = poll([], {
      allowHourSelection: true,
      fixedDuration: 1,
      selectedStartTimes: [],
    });
    expect(getPollSlots(old)).toHaveLength(2);
  });

  it("keeps no answer apart from no", () => {
    expect(getAnswer({ a: true, b: false }, "a")).toBe("yes");
    expect(getAnswer({ a: true, b: false }, "b")).toBe("no");
    expect(getAnswer({ a: true, b: false }, "c")).toBe("unanswered");
  });

  it("returns all best options when they tie, and none without a yes", () => {
    expect(
      getBestSlots(poll([{ "2027-01-12": true }, { "2027-01-13": true }])),
    ).toMatchObject({ count: 1, slots: [{}, {}] });
    expect(getBestSlots(poll([{ "2027-01-12": false }]))).toEqual({
      count: 0,
      slots: [],
    });
  });

  it("wraps a time range at midnight", () => {
    expect(formatTimeSlotRange("09:30", 1.5)).toBe("09:30-11:00");
    expect(formatTimeSlotRange("23:00", 2)).toBe("23:00-01:00");
  });
});
