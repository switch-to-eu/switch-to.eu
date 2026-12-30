"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, DoorOpen, Loader2, Pencil } from "lucide-react";
import { Button } from "@switch-to-eu/ui/components/button";
import { Loading } from "@components/game-message";
import { QuestionListEditor } from "@components/question-list-editor";
import { useQuestionDraft } from "@hooks/use-question-draft";
import { getOptionLabel, isComplete, newQuestion } from "@/lib/questions";
import type { EditableQuestion } from "@/lib/interfaces";

interface DraftPanelProps {
  quizId: string;
  encryptionKey: string;
  adminToken: string;
  version: number;
  isBusy: boolean;
  onOpenLobby: () => Promise<boolean>;
  onDenied: () => void;
}

function QuestionSummary({ question, number }: { question: EditableQuestion; number: number }) {
  const t = useTranslations("admin");
  const { text, options, correctIndex } = question;

  return (
    <li className="space-y-2 py-4 first:pt-0 last:pb-0">
      <p className="font-semibold wrap-anywhere">
        {number}. {text || <span className="font-normal italic">{t("emptyQuestion")}</span>}
      </p>
      <ul className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {options.map((option, i) => {
          const isCorrect = i === correctIndex;
          return (
            <li key={i} className={`flex gap-2 ${isCorrect ? "font-semibold text-success" : ""}`}>
              <span>{getOptionLabel(i)}</span>
              <span className="min-w-0 wrap-anywhere">
                {option || <span className="italic">{t("emptyOption")}</span>}
              </span>
              {isCorrect && (
                <>
                  <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span className="sr-only">{t("correctAnswer")}</span>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {!isComplete(question) && <p className="text-sm text-warning">{t("incompleteQuestion")}</p>}
    </li>
  );
}

/** Edit the questions, then open the lobby. */
export function DraftPanel({
  quizId,
  encryptionKey,
  adminToken,
  version,
  isBusy,
  onOpenLobby,
  onDenied,
}: DraftPanelProps) {
  const t = useTranslations("admin");
  const [isEditing, setIsEditing] = useState(false);
  const [isFlushing, setIsFlushing] = useState(false);
  const { questions, status, change, flush, discard, retryLoad } = useQuestionDraft({
    quizId,
    adminToken,
    encryptionKey,
    version,
    isEditing,
  });

  useEffect(() => {
    if (status === "denied") onDenied();
  }, [status, onDenied]);

  if (!questions) {
    if (status !== "failed") return <Loading />;
    return (
      <div role="alert" className="space-y-4 text-center">
        <p>{t("loadFailed")}</p>
        <Button onClick={() => void retryLoad()}>{t("tryAgain")}</Button>
      </div>
    );
  }

  const incompleteCount = questions.filter((q) => !isComplete(q)).length;
  const canOpen = questions.length > 0 && incompleteCount === 0;

  const handleDone = async () => {
    setIsFlushing(true);
    if (await flush()) setIsEditing(false);
    setIsFlushing(false);
  };

  const handleOpenLobby = async () => {
    setIsFlushing(true);
    if (await flush()) await onOpenLobby();
    setIsFlushing(false);
  };

  return (
    <div className="space-y-6">
      <section aria-labelledby="questions-heading">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id="questions-heading" className="font-heading text-3xl uppercase text-tool-primary">
            {t("questions", { count: questions.length })}
          </h2>
          <div className="flex items-center gap-3">
            {isEditing && (
              <span role="status" className="text-sm text-muted-foreground">
                {status === "saving" ? t("saving") : status === "saved" ? t("saved") : ""}
              </span>
            )}
            {isEditing ? (
              <Button variant="secondary" disabled={isFlushing} onClick={() => void handleDone()}>
                <Check aria-hidden="true" />
                {t("doneButton")}
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  if (questions.length === 0) change([newQuestion()]);
                  setIsEditing(true);
                }}
              >
                <Pencil aria-hidden="true" />
                {t("editButton")}
              </Button>
            )}
          </div>
        </div>

        {(status === "failed" || status === "conflict") && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-destructive"
          >
            <p>{t(status === "conflict" ? "saveConflict" : "saveFailed")}</p>
            <Button
              variant="secondary"
              onClick={() => void (status === "conflict" ? discard() : flush())}
            >
              {t(status === "conflict" ? "loadOther" : "tryAgain")}
            </Button>
          </div>
        )}

        {isEditing ? (
          <QuestionListEditor questions={questions} onChange={change} showErrors={false} />
        ) : (
          <div className="rounded-3xl border border-black/10 bg-card p-4 sm:p-6">
            {questions.length === 0 ? (
              <p>{t("noQuestions")}</p>
            ) : (
              <ol className="divide-y divide-black/10">
                {questions.map((question, i) => (
                  <QuestionSummary key={question.id} question={question} number={i + 1} />
                ))}
              </ol>
            )}
          </div>
        )}
      </section>

      <div className="space-y-3">
        {!canOpen && (
          <p id="open-lobby-reason" className="text-center text-sm text-warning">
            {questions.length === 0
              ? t("needQuestions")
              : t("needCompleteQuestions", { count: incompleteCount })}
          </p>
        )}
        <Button
          size="lg"
          className="w-full"
          onClick={() => void handleOpenLobby()}
          disabled={isBusy || isFlushing || !canOpen}
          aria-describedby={canOpen ? undefined : "open-lobby-reason"}
        >
          {isBusy || isFlushing ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <DoorOpen aria-hidden="true" />
          )}
          {t("openLobby")}
        </Button>
      </div>
    </div>
  );
}
