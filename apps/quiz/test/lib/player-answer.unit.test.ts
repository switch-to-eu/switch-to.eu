import { describe, expect, it } from "vitest";
import { getAnswerTo, updateAnswer, type PlayerAnswer } from "@/lib/player-answer";

const saved: PlayerAnswer = { questionIndex: 1, selectedIndex: 2, status: "saved" };

describe("getAnswerTo", () => {
  it("shows an error only with its own question", () => {
    const late: PlayerAnswer = { questionIndex: 0, selectedIndex: 1, status: "tooLate" };

    expect(getAnswerTo(0, late)).toEqual({ answer: null, error: "tooLate" });
    expect(getAnswerTo(1, late)).toEqual({ answer: null, error: null });
  });

  it("shows a sent answer only with its own question", () => {
    expect(getAnswerTo(1, saved)).toEqual({ answer: saved, error: null });
    expect(getAnswerTo(2, saved)).toEqual({ answer: null, error: null });
    expect(getAnswerTo(undefined, null)).toEqual({ answer: null, error: null });
  });
});

describe("updateAnswer", () => {
  it("ignores a slow response about an earlier question", () => {
    expect(updateAnswer(saved, { questionIndex: 0, selectedIndex: 1, status: "tooLate" })).toBe(saved);
  });

  it("replaces the answer to the same or an earlier question", () => {
    const failed: PlayerAnswer = { ...saved, status: "notSent" };
    const next: PlayerAnswer = { questionIndex: 2, selectedIndex: 0, status: "sending" };

    expect(updateAnswer(saved, failed)).toBe(failed);
    expect(updateAnswer(saved, next)).toBe(next);
    expect(updateAnswer(null, next)).toBe(next);
  });
});
