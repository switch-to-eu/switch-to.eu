import { describe, expect, it } from "vitest";
import { hasSameQuestions } from "@/lib/questions";
import type { EditableQuestion } from "@/lib/interfaces";

const question: EditableQuestion = { id: "a", text: "Q", options: ["1", "2"], correctIndex: 0 };

describe("hasSameQuestions", () => {
  it("compares the content and not the ids", () => {
    expect(hasSameQuestions([question], [{ ...question, id: "b", timerOverride: undefined }])).toBe(true);
  });

  it("sees a change in the text, the options, the answer, the timer or the order", () => {
    const other = { ...question, text: "Other" };
    for (const changed of [
      [other],
      [{ ...question, options: ["1", "3"] }],
      [{ ...question, correctIndex: 1 }],
      [{ ...question, timerOverride: 10 }],
      [question, other],
    ]) {
      expect(hasSameQuestions([question], changed)).toBe(false);
    }
    expect(hasSameQuestions([question, other], [other, question])).toBe(false);
  });
});
