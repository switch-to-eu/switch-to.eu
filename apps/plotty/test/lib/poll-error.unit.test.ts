import { describe, expect, it } from "vitest";
import { getPollError } from "@/lib/poll-error";

const open = {
  hasPoll: true,
  hasBadKey: false,
  status: "pending",
  isOffline: false,
} as const;

describe("getPollError", () => {
  it("keeps the poll on screen while the live updates reconnect", () => {
    expect(getPollError({ ...open, status: "connecting" })).toBeNull();
    expect(
      getPollError({ ...open, status: "connecting", isOffline: true }),
    ).toBeNull();
    expect(getPollError({ ...open, status: "error" })).toBeNull();
  });

  it("shows an error when the first load gets no answer", () => {
    const loading = { ...open, hasPoll: false, status: "connecting" } as const;
    expect(getPollError(loading)).toBeNull();
    expect(getPollError({ ...loading, isOffline: true })).toBe("failed");
    expect(getPollError({ ...loading, status: "error" })).toBe("failed");
  });

  it("replaces an open poll that is deleted or expired", () => {
    for (const errorCode of ["NOT_FOUND", "BAD_REQUEST"]) {
      expect(getPollError({ ...open, status: "error", errorCode })).toBe(
        "notFound",
      );
    }
  });

  it("reports a missing or wrong key", () => {
    expect(getPollError({ ...open, hasPoll: false, hasBadKey: true })).toBe(
      "incompleteLink",
    );
  });
});
