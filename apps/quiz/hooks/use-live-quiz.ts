"use client";

import { useEffect, useState } from "react";
import { decryptData } from "@switch-to-eu/db/crypto";

import { useLive } from "@switch-to-eu/rpc/client";
import { rpc } from "@/lib/rpc-client";
import { computeScoring, type ScoringResult } from "@/lib/compute-scoring";
import type { DecryptedQuizData, QuestionContent } from "@/lib/interfaces";
import type { ParticipantInfo, QuizGone, QuizResponse, QuizStateUpdate } from "@/server/db/types";

export interface LiveQuiz {
  quiz: QuizResponse;
  title: string;
  participants: ParticipantInfo[];
  /** Clock of the server minus the clock of this device, in ms */
  clockOffset: number;
  /** In the active state */
  question:
    | (QuestionContent & { totalAnswers: number; timerSeconds: number; startedAt: string })
    | null;
  /** In the results and finished states. Computed from server data, so a reload changes nothing. */
  scoring: ScoringResult | null;
}

type Result =
  | { status: "loading" }
  | { status: "ready"; live: LiveQuiz }
  | { status: "notFound" }
  | { status: "decryption" };

const QUIZ_ID = /^[A-Za-z0-9]{10}$/;
const RETRY_MS = 5000;

async function decryptUpdate(
  update: QuizStateUpdate,
  encryptionKey: string,
  clockOffset: number,
): Promise<LiveQuiz> {
  const { quiz, participants, currentQuestion, played } = update;
  const [{ title }, question, scoring] = await Promise.all([
    decryptData<DecryptedQuizData>(quiz.encryptedData, encryptionKey),
    currentQuestion
      ? decryptData<QuestionContent>(currentQuestion.encryptedQuestion, encryptionKey)
      : null,
    played ? computeScoring({ encryptionKey, participants, played }) : null,
  ]);

  return {
    quiz,
    title,
    participants,
    clockOffset,
    question:
      question && currentQuestion
        ? {
            text: question.text,
            options: question.options,
            totalAnswers: currentQuestion.totalAnswers,
            timerSeconds: currentQuestion.timerSeconds,
            startedAt: currentQuestion.startedAt,
          }
        : null,
    scoring,
  };
}

/** Follow a quiz live and decrypt each update. */
export function useLiveQuiz(quizId: string, encryptionKey: string) {
  const isValidId = QUIZ_ID.test(quizId);
  const [received, setReceived] = useState<{
    update: QuizStateUpdate | QuizGone;
    clockOffset: number;
  } | null>(null);
  const [result, setResult] = useState<Result>({ status: "loading" });

  const { status, error, reset } = useLive({
    key: quizId,
    enabled: isValidId && !!encryptionKey,
    open: (options) => rpc.quiz.subscribe({ quizId }, options),
    isLast: (update) => "gone" in update,
    onData: (update) =>
      setReceived({
        update,
        clockOffset: "gone" in update ? 0 : update.serverNow - Date.now(),
      }),
  });

  useEffect(() => {
    if (!received) return;
    let isOutdated = false;

    const decrypt = async (): Promise<Result> => {
      if ("gone" in received.update) return { status: "notFound" };
      try {
        const live = await decryptUpdate(received.update, encryptionKey, received.clockOffset);
        return { status: "ready", live };
      } catch {
        return { status: "decryption" };
      }
    };

    void decrypt().then((next) => {
      if (!isOutdated) setResult(next);
    });
    return () => {
      isOutdated = true;
    };
  }, [received, encryptionKey]);

  // The connection retries by itself, but not after an answer such as "too many requests"
  useEffect(() => {
    if (status !== "error") return;
    const timer = setTimeout(reset, RETRY_MS);
    return () => clearTimeout(timer);
  }, [status, reset]);

  return {
    result: isValidId ? result : ({ status: "notFound" } satisfies Result),
    isReconnecting:
      status === "error" || (status === "connecting" && (result.status === "ready" || !!error)),
  };
}
