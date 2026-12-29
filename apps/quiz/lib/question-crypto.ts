import { decryptData, encryptData } from "@switch-to-eu/db/crypto";
import { NO_ANSWER_KEY, type DecryptedQuestion } from "@/lib/interfaces";

export interface EncryptedQuestion {
  encryptedQuestion: string;
  /** Empty in quizzes from before the split. There, the question itself has the answer. */
  encryptedAnswerKey: string;
}

/** The correct answer is a separate value, so players can get the question without it. */
export async function encryptQuestion(
  { text, options, correctIndex }: DecryptedQuestion,
  key: string,
): Promise<EncryptedQuestion> {
  const [encryptedQuestion, encryptedAnswerKey] = await Promise.all([
    encryptData({ text, options }, key),
    encryptData({ correctIndex }, key),
  ]);
  return { encryptedQuestion, encryptedAnswerKey };
}

export async function decryptQuestion(
  { encryptedQuestion, encryptedAnswerKey }: EncryptedQuestion,
  key: string,
): Promise<DecryptedQuestion> {
  const [question, answerKey] = await Promise.all([
    decryptData<Partial<DecryptedQuestion> & Omit<DecryptedQuestion, "correctIndex">>(
      encryptedQuestion,
      key,
    ),
    encryptedAnswerKey
      ? decryptData<{ correctIndex: number }>(encryptedAnswerKey, key)
      : null,
  ]);
  return {
    text: question.text,
    options: question.options,
    correctIndex: answerKey?.correctIndex ?? question.correctIndex ?? NO_ANSWER_KEY,
  };
}
