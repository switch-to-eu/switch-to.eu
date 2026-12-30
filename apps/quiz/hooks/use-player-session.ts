"use client";

import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { decryptData, encryptData } from "@switch-to-eu/db/crypto";

import { getErrorCode } from "@switch-to-eu/rpc/client";
import { orpc } from "@/lib/rpc-client";
import { readSessionId, removeSessionId, saveSessionId } from "@/lib/player-session";
import { getAnswerTo, updateAnswer, type PlayerAnswer } from "@/lib/player-answer";
import type { DecryptedAnswer } from "@/lib/interfaces";
import type { ParticipantInfo } from "@/server/db/types";

interface PlayerSession {
  sessionId: string;
  participantId: string;
}

/** The player in this browser: join, continue after a reload, and answer. */
export function usePlayerSession(
  quizId: string,
  encryptionKey: string,
  participants?: ParticipantInfo[],
) {
  /** undefined while the server checks a stored session */
  const [session, setSession] = useState<PlayerSession | null>();
  const [answer, setAnswer] = useState<PlayerAnswer | null>(null);

  const { mutateAsync: joinQuiz } = useMutation(orpc.quiz.join.mutationOptions());
  const { mutateAsync: sendAnswer } = useMutation(orpc.quiz.submitAnswer.mutationOptions());
  const { mutateAsync: resumeSession } = useMutation(
    orpc.quiz.resume.mutationOptions({
      retry: (count, error) =>
        count < 5 && !["FORBIDDEN", "NOT_FOUND"].includes(getErrorCode(error) ?? ""),
    }),
  );

  const resume = useCallback(async () => {
    const sessionId = readSessionId(quizId);
    if (!sessionId) {
      setSession(null);
      return;
    }

    try {
      const { participantId, answer: stored } = await resumeSession({ quizId, sessionId });
      if (stored) {
        const { selectedIndex } = await decryptData<DecryptedAnswer>(
          stored.encryptedAnswer,
          encryptionKey,
        );
        setAnswer({ questionIndex: stored.questionIndex, selectedIndex, status: "saved" });
      }
      saveSessionId(quizId, sessionId);
      setSession({ sessionId, participantId });
    } catch (error) {
      if (["FORBIDDEN", "NOT_FOUND"].includes(getErrorCode(error) ?? "")) {
        removeSessionId(quizId);
        setAnswer(null);
        setSession(null);
      } else {
        setSession((current) => current ?? null);
      }
    }
  }, [quizId, encryptionKey, resumeSession]);

  const isMissing =
    !!session && !!participants && !participants.some((p) => p.id === session.participantId);

  // On load, and when the host starts a new round without this player. In both
  // cases the server decides: an update from before the join can still be on its way.
  useEffect(() => {
    if (encryptionKey) void resume();
  }, [encryptionKey, resume, isMissing]);

  const join = async (nickname: string) => {
    const { sessionId, participantId } = await joinQuiz({ quizId, nickname });
    saveSessionId(quizId, sessionId);
    setAnswer(null);
    setSession({ sessionId, participantId });
  };

  const submitAnswer = async (questionIndex: number, selectedIndex: number) => {
    if (!session || getAnswerTo(questionIndex, answer).answer) return;

    const setStatus = (status: PlayerAnswer["status"]) =>
      setAnswer((current) => updateAnswer(current, { questionIndex, selectedIndex, status }));

    setStatus("sending");
    try {
      const encryptedAnswer = await encryptData(
        { selectedIndex } satisfies DecryptedAnswer,
        encryptionKey,
      );
      await sendAnswer({ quizId, sessionId: session.sessionId, questionIndex, encryptedAnswer });
      setStatus("saved");
    } catch (error) {
      switch (getErrorCode(error)) {
        case "CONFLICT": // Already answered, for example in another tab
        case "FORBIDDEN":
          await resume();
          // The server gave no answer for this question
          setAnswer((current) =>
            current?.questionIndex === questionIndex && current.status === "sending"
              ? { ...current, status: "notSent" }
              : current,
          );
          break;
        case "PRECONDITION_FAILED":
          setStatus("tooLate");
          break;
        default:
          setStatus("notSent");
      }
    }
  };

  return { session, answer, join, submitAnswer };
}
