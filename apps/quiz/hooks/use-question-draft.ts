"use client";

import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import { getErrorCode } from "@switch-to-eu/rpc/client";
import { orpc } from "@/lib/rpc-client";
import { decryptQuestion, encryptQuestion } from "@/lib/question-crypto";
import { createQuestionId, hasSameQuestions } from "@/lib/questions";
import type { EditableQuestion } from "@/lib/interfaces";

const SAVE_DELAY_MS = 500;
const NOT_LOADED: EditableQuestion[] = [];

/**
 * - `conflict`: the questions were changed in another window or through MCP
 * - `denied`: the host link has a wrong token
 */
export type SaveStatus = "saved" | "saving" | "failed" | "conflict" | "denied";

interface QuestionDraftOptions {
  quizId: string;
  adminToken: string;
  encryptionKey: string;
  /** Version of the quiz on the server */
  version: number;
  isEditing: boolean;
}

/**
 * The questions on the host page. While the host edits, the text on screen is
 * the truth: it is saved as a whole, one request at a time, and an update from
 * the server never replaces it.
 */
export function useQuestionDraft({
  quizId,
  adminToken,
  encryptionKey,
  version,
  isEditing,
}: QuestionDraftOptions) {
  const [questions, setQuestions] = useState<EditableQuestion[] | null>(null);
  const [status, setStatus] = useState<SaveStatus>("saved");

  // The same list in both means that there is nothing to save
  const latest = useRef(NOT_LOADED);
  const saved = useRef(NOT_LOADED);
  const savedVersion = useRef(0);
  /** Sent, but the response did not arrive. The server can have it. */
  const unconfirmed = useRef<EditableQuestion[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));

  const { mutateAsync: getQuestions } = useMutation(orpc.quiz.getQuestions.mutationOptions());
  const { mutateAsync: saveQuestions } = useMutation(orpc.quiz.saveQuestions.mutationOptions());

  const fetchQuestions = useCallback(async () => {
    const response = await getQuestions({ quizId, adminToken });
    const loaded: EditableQuestion[] = await Promise.all(
      response.questions.map(async (q) => ({
        ...(await decryptQuestion(q, encryptionKey)),
        id: createQuestionId(),
        timerOverride: q.timerOverride ?? undefined,
      })),
    );
    return { loaded, version: response.version };
  }, [quizId, adminToken, encryptionKey, getQuestions]);

  const load = useCallback(async () => {
    const before = latest.current;
    try {
      const { loaded, version: loadedVersion } = await fetchQuestions();
      // The host started to type in the meantime
      if (latest.current !== before) return;

      latest.current = loaded;
      saved.current = loaded;
      savedVersion.current = loadedVersion;
      unconfirmed.current = null;
      setQuestions(loaded);
      setStatus("saved");
    } catch (error) {
      setStatus(getErrorCode(error) === "FORBIDDEN" ? "denied" : "failed");
    }
  }, [fetchQuestions]);

  /** A conflict with our own save, of which the response got lost, is not a conflict. */
  const confirmLostSave = async (): Promise<boolean> => {
    const sent = unconfirmed.current;
    if (!sent) return false;
    try {
      const { loaded, version: loadedVersion } = await fetchQuestions();
      if (!hasSameQuestions(loaded, sent)) return false;
      saved.current = sent;
      savedVersion.current = loadedVersion;
      unconfirmed.current = null;
      return true;
    } catch {
      return false;
    }
  };

  const save = async (): Promise<boolean> => {
    const snapshot = latest.current;
    if (snapshot === saved.current) {
      setStatus("saved");
      return true;
    }
    try {
      const response = await saveQuestions({
        quizId,
        adminToken,
        baseVersion: savedVersion.current,
        questions: await Promise.all(
          snapshot.map(async (question) => ({
            ...(await encryptQuestion(question, encryptionKey)),
            timerOverride: question.timerOverride,
          })),
        ),
      });
      saved.current = snapshot;
      savedVersion.current = response.version;
      unconfirmed.current = null;
      if (latest.current === snapshot) setStatus("saved");
      return true;
    } catch (error) {
      const code = getErrorCode(error);
      if (code === "CONFLICT" && (await confirmLostSave())) return save();
      if (!code) unconfirmed.current = snapshot;
      setStatus(code === "CONFLICT" ? "conflict" : "failed");
      return false;
    }
  };

  /** Save now. Resolves to false when the server does not have the latest text. */
  const flush = (): Promise<boolean> => {
    clearTimeout(timer.current);
    queue.current = queue.current.then(save);
    return queue.current;
  };

  const change = (next: EditableQuestion[]) => {
    latest.current = next;
    setQuestions(next);
    setStatus("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
  };

  const discard = () => {
    clearTimeout(timer.current);
    // load() replaces the edits only after the other version is here.
    return load();
  };

  useEffect(() => {
    const isOwnChange = version <= savedVersion.current;
    if (isEditing || isOwnChange || latest.current !== saved.current) return;
    void load();
  }, [version, isEditing, load]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (latest.current !== saved.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  return { questions, status, change, flush, discard, retryLoad: load };
}
