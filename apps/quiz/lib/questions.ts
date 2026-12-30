import { NO_ANSWER_KEY, type EditableQuestion } from "@/lib/interfaces";

export function newQuestion(id: string = createQuestionId()): EditableQuestion {
  return { id, text: "", options: ["", "", "", ""], correctIndex: NO_ANSWER_KEY };
}

export function createQuestionId(): string {
  return Math.random().toString(36).slice(2);
}

/** What is still missing in a question */
export function getQuestionProblems({ text, options, correctIndex }: Omit<EditableQuestion, "id">) {
  return {
    text: !text.trim(),
    options: options.map((option) => !option.trim()),
    correctAnswer: options[correctIndex] === undefined,
  };
}

export function isComplete(question: Omit<EditableQuestion, "id">): boolean {
  const problems = getQuestionProblems(question);
  return !problems.text && !problems.correctAnswer && !problems.options.includes(true);
}

/** The same content. The ids are new after each load, so they do not count. */
export function hasSameQuestions(a: EditableQuestion[], b: EditableQuestion[]): boolean {
  const toText = (questions: EditableQuestion[]) =>
    JSON.stringify(
      questions.map((q) => [q.text, q.options, q.correctIndex, q.timerOverride ?? null]),
    );
  return toText(a) === toText(b);
}

/** A, B, C ... */
export function getOptionLabel(index: number): string {
  return String.fromCharCode(65 + index);
}
