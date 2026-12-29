"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, BarChart3, Check, Eye, EyeOff, Flag, Play, RotateCcw, SkipForward } from "lucide-react";
import { Button } from "@switch-to-eu/ui/components/button";
import { AnswerDistribution } from "@components/answer-distribution";
import { ConfirmButton } from "@components/confirm-button";
import { CountdownTimer } from "@components/countdown-timer";
import { Leaderboard } from "@components/leaderboard";
import { ParticipantList } from "@components/participant-list";
import { Podium } from "@components/podium";
import { QrShareDisplay } from "@components/qr-share-display";
import { QuestionHeading } from "@components/question-heading";
import { useCountdown } from "@hooks/use-countdown";
import type { LiveQuiz } from "@hooks/use-live-quiz";
import { getOptionLabel } from "@/lib/questions";

const CARD = "rounded-3xl border border-black/10 bg-card p-4 sm:p-6";

interface HostScreenProps {
  live: LiveQuiz;
  isBusy: boolean;
  error: string | null;
}

interface HostLobbyProps extends HostScreenProps {
  shareUrl: string;
  onStart: () => Promise<boolean>;
  onBackToEditing: () => Promise<boolean>;
}

export function HostLobby({ live, isBusy, error, shareUrl, onStart, onBackToEditing }: HostLobbyProps) {
  const t = useTranslations("quiz.lobby");
  const tAdmin = useTranslations("admin");
  const isEmpty = live.participants.length === 0;

  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div className={CARD}>
        <QrShareDisplay shareUrl={shareUrl} />
      </div>
      <div className="space-y-6">
        <div className={CARD}>
          <ParticipantList participants={live.participants} />
        </div>
        <div className="space-y-3">
          {isEmpty && (
            <p id="start-reason" className="text-center text-sm text-warning">
              {t("needParticipants")}
            </p>
          )}
          <Button
            size="lg"
            className="w-full"
            onClick={() => void onStart()}
            disabled={isBusy || isEmpty}
            aria-describedby={isEmpty ? "start-reason" : undefined}
          >
            <Play aria-hidden="true" />
            {t("startQuiz")}
          </Button>
          <ConfirmButton
            variant="ghost"
            className="w-full"
            disabled={isBusy}
            needsConfirm={!isEmpty}
            title={tAdmin("backToDraftTitle")}
            description={tAdmin("backToDraftConfirm", { count: live.participants.length })}
            confirmLabel={tAdmin("backToDraft")}
            cancelLabel={tAdmin("cancel")}
            onConfirm={onBackToEditing}
            error={error}
          >
            <ArrowLeft aria-hidden="true" />
            {tAdmin("backToDraft")}
          </ConfirmButton>
        </div>
      </div>
    </div>
  );
}

interface HostQuestionProps extends HostScreenProps {
  onShowResults: () => Promise<boolean>;
  /** The correct answer comes from the server only when the host asks for it */
  getCorrectIndex: () => Promise<number | null>;
}

export function HostQuestion({ live, isBusy, onShowResults, getCorrectIndex }: HostQuestionProps) {
  const t = useTranslations("quiz");
  const tAdmin = useTranslations("admin");
  const [correctIndex, setCorrectIndex] = useState<number | null>(null);
  const { quiz, question, participants, clockOffset } = live;

  const countdown = useCountdown({
    startedAt: question?.startedAt ?? "",
    timerSeconds: question?.timerSeconds ?? 0,
    clockOffset,
    enabled: true,
  });
  if (!question) return null;

  const isAnswerShown = correctIndex !== null;
  const hasEveryoneAnswered = question.totalAnswers >= participants.length;
  const isReady = hasEveryoneAnswered || countdown.isExpired;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex min-h-16 items-center justify-between gap-4 sm:min-h-20">
        <p className="text-lg font-medium">
          {t("active.question", { current: quiz.currentQuestion + 1, total: quiz.questionCount })}
        </p>
        {!countdown.noTimer && (
          <CountdownTimer secondsLeft={countdown.secondsLeft} progress={countdown.progress} />
        )}
      </div>

      <QuestionHeading text={question.text} isLarge />

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        {question.options.map((option, i) => {
          const isCorrect = i === correctIndex;
          return (
            <li
              key={i}
              className={`flex min-h-16 items-center gap-4 rounded-3xl border px-4 py-3 text-xl font-semibold sm:min-h-24 sm:px-6 sm:text-2xl ${
                isCorrect ? "border-success bg-success/10 text-success" : "border-black/10 bg-card"
              }`}
            >
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-full font-bold text-white ${
                  isCorrect ? "bg-success" : "bg-tool-primary"
                }`}
              >
                {getOptionLabel(i)}
              </span>
              <span className="min-w-0 flex-1 wrap-anywhere">{option}</span>
              {isCorrect && (
                <>
                  <Check className="size-6 shrink-0" aria-hidden="true" />
                  <span className="sr-only">{tAdmin("correctAnswer")}</span>
                </>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <p role="status" className="mr-auto text-lg">
          <span className="font-bold tabular-nums">
            {tAdmin("answeredCount", { count: question.totalAnswers, total: participants.length })}
          </span>{" "}
          {hasEveryoneAnswered ? tAdmin("everyoneAnswered") : countdown.isExpired && t("active.timeUp")}
        </p>
        <Button
          variant="ghost"
          size="lg"
          aria-pressed={isAnswerShown}
          onClick={() =>
            isAnswerShown ? setCorrectIndex(null) : void getCorrectIndex().then(setCorrectIndex)
          }
        >
          {isAnswerShown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          {tAdmin(isAnswerShown ? "hideAnswer" : "showAnswer")}
        </Button>
        <Button
          size="lg"
          variant={isReady ? "default" : "secondary"}
          onClick={() => void onShowResults()}
          disabled={isBusy}
        >
          <BarChart3 aria-hidden="true" />
          {t("results.showResults")}
        </Button>
      </div>
    </div>
  );
}

interface HostResultsProps extends HostScreenProps {
  onNext: () => Promise<boolean>;
  onFinish: () => Promise<boolean>;
}

export function HostResults({ live, isBusy, error, onNext, onFinish }: HostResultsProps) {
  const t = useTranslations("quiz.results");
  const tAdmin = useTranslations("admin");
  const { quiz, scoring } = live;
  const result = scoring?.questionResults.find((r) => r.questionIndex === quiz.currentQuestion);
  const questionsLeft = quiz.questionCount - quiz.currentQuestion - 1;
  const isLast = questionsLeft === 0;

  return (
    <div className="space-y-6">
      {result && (
        <div className={`${CARD} space-y-6`}>
          <QuestionHeading text={result.question.text} isLarge />
          <AnswerDistribution result={result} />
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <ConfirmButton
          size="lg"
          variant={isLast ? "default" : "ghost"}
          disabled={isBusy}
          needsConfirm={!isLast}
          title={tAdmin("finishTitle")}
          description={tAdmin("finishConfirm", { count: questionsLeft })}
          confirmLabel={t("finishQuiz")}
          cancelLabel={tAdmin("cancel")}
          onConfirm={onFinish}
          error={error}
        >
          <Flag aria-hidden="true" />
          {t("finishQuiz")}
        </ConfirmButton>
        {!isLast && (
          <Button size="lg" onClick={() => void onNext()} disabled={isBusy}>
            <SkipForward aria-hidden="true" />
            {t("nextQuestion")}
          </Button>
        )}
      </div>

      {scoring && quiz.scoringEnabled && quiz.leaderboardEnabled && (
        <Leaderboard entries={scoring.leaderboard} />
      )}
    </div>
  );
}

interface HostFinishedProps extends HostScreenProps {
  onReset: () => Promise<boolean>;
}

export function HostFinished({ live, isBusy, error, onReset }: HostFinishedProps) {
  const t = useTranslations("quiz.finished");
  const tAdmin = useTranslations("admin");
  const { quiz, scoring } = live;

  return (
    <div className="space-y-8">
      <h1 className="text-center font-heading text-4xl uppercase text-tool-primary text-balance sm:text-5xl">
        {t("title")}
      </h1>

      {scoring && quiz.scoringEnabled && (
        <>
          {quiz.leaderboardEnabled ? (
            <Podium entries={scoring.leaderboard} />
          ) : (
            <p className="text-center">{tAdmin("onlyHostSeesScores")}</p>
          )}
          <Leaderboard entries={scoring.leaderboard} showAll />
        </>
      )}

      {scoring && (
        <section className="space-y-4">
          <h2 className="font-heading text-3xl uppercase text-tool-primary">
            {tAdmin("resultsPerQuestion")}
          </h2>
          {scoring.questionResults.map((result) => (
            <div key={result.questionIndex} className={`${CARD} space-y-4`}>
              <h3 className="font-sans text-xl font-extrabold wrap-anywhere">
                {result.questionIndex + 1}. {result.question.text}
              </h3>
              <AnswerDistribution result={result} />
            </div>
          ))}
        </section>
      )}

      <ConfirmButton
        size="lg"
        className="w-full"
        disabled={isBusy}
        title={tAdmin("resetTitle")}
        description={tAdmin("resetConfirm")}
        confirmLabel={tAdmin("resetAction")}
        cancelLabel={tAdmin("cancel")}
        onConfirm={onReset}
        error={error}
      >
        <RotateCcw aria-hidden="true" />
        {tAdmin("resetQuiz")}
      </ConfirmButton>
    </div>
  );
}
