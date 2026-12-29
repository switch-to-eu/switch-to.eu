export type AnswerError = "tooLate" | "notSent";

/** The answer of this player to one question, and what happened to it */
export interface PlayerAnswer {
  questionIndex: number;
  selectedIndex: number;
  status: "sending" | "saved" | AnswerError;
}

/** A slow response about an earlier question must not replace the answer to a later one. */
export function updateAnswer(current: PlayerAnswer | null, next: PlayerAnswer): PlayerAnswer {
  return current && current.questionIndex > next.questionIndex ? current : next;
}

/** What to show with a question. An error about another question does not count. */
export function getAnswerTo(
  questionIndex: number | undefined,
  answer: PlayerAnswer | null,
): { answer: PlayerAnswer | null; error: AnswerError | null } {
  if (answer?.questionIndex !== questionIndex || !answer) return { answer: null, error: null };
  if (answer.status === "tooLate" || answer.status === "notSent") {
    return { answer: null, error: answer.status };
  }
  return { answer, error: null };
}
