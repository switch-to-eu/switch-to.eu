"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import { AnswerButtons } from "@components/answer-buttons";
import { AnswerDistribution } from "@components/answer-distribution";
import { CountdownTimer } from "@components/countdown-timer";
import { GameMessage } from "@components/game-message";
import { Leaderboard } from "@components/leaderboard";
import { ParticipantList } from "@components/participant-list";
import { Podium } from "@components/podium";
import { QuestionHeading } from "@components/question-heading";
import type { useCountdown } from "@hooks/use-countdown";
import type { LiveQuiz } from "@hooks/use-live-quiz";
import type { AnswerError, PlayerAnswer } from "@/lib/player-answer";
import { getErrorCode } from "@switch-to-eu/rpc/client";

const JOIN_ERRORS = {
  CONFLICT: "nicknameTaken",
  FORBIDDEN: "full",
  PRECONDITION_FAILED: "closed",
  TOO_MANY_REQUESTS: "rateLimit",
} as const;

function CreateQuizLink({ children }: { children: React.ReactNode }) {
  return (
    <Button asChild size="lg">
      <Link href="/create">{children}</Link>
    </Button>
  );
}

interface JoinFormProps {
  title: string;
  nickname: string;
  onNicknameChange: (nickname: string) => void;
  onJoin: (nickname: string) => Promise<void>;
}

export function JoinForm({ title, nickname, onNicknameChange, onJoin }: JoinFormProps) {
  const t = useTranslations("quiz.join");
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<
    (typeof JOIN_ERRORS)[keyof typeof JOIN_ERRORS] | "failed" | null
  >(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim() || isJoining) return;

    setIsJoining(true);
    setError(null);
    try {
      await onJoin(nickname.trim());
    } catch (cause) {
      const code = getErrorCode(cause) as keyof typeof JOIN_ERRORS | undefined;
      setError((code && JOIN_ERRORS[code]) ?? "failed");
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-8 py-4 sm:py-10">
      <h1 className="text-center font-heading text-4xl uppercase text-tool-primary text-balance wrap-anywhere sm:text-5xl">
        {title}
      </h1>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="nickname" className="mb-2 block font-medium">
            {t("nickname")}
          </label>
          <Input
            id="nickname"
            value={nickname}
            onChange={(e) => onNicknameChange(e.target.value)}
            maxLength={30}
            required
            autoComplete="nickname"
            aria-invalid={!!error}
            aria-describedby={error ? "nickname-error nickname-hint" : "nickname-hint"}
            className="h-12 text-lg md:text-lg"
          />
          {error && (
            <p id="nickname-error" role="alert" className="mt-2 text-sm text-destructive">
              {t(`error.${error}`)}
            </p>
          )}
          <p id="nickname-hint" className="mt-2 text-sm text-muted-foreground">
            {t.rich("nicknameHint", {
              link: (chunks) => (
                <Link href="/privacy" className="underline underline-offset-4">
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={isJoining}>
          {isJoining && <Loader2 className="animate-spin" aria-hidden="true" />}
          {isJoining ? t("joining") : t("joinButton")}
        </Button>
      </form>
    </div>
  );
}

/** For someone who opens the link and is not in the game */
export function NotJoined({ state }: { state: "draft" | "active" | "finished" }) {
  const t = useTranslations(`quiz.notJoined.${state}`);
  const tFinished = useTranslations("quiz.finished");

  return (
    <GameMessage title={t("title")}>
      <p>{t("message")}</p>
      {state !== "draft" && <CreateQuizLink>{tFinished("createQuiz")}</CreateQuizLink>}
    </GameMessage>
  );
}

export function PlayerLobby({ live, participantId }: { live: LiveQuiz; participantId: string }) {
  const t = useTranslations("quiz.lobby");

  return (
    <div className="mx-auto max-w-2xl space-y-8 text-center">
      <div className="space-y-3">
        <h1 className="font-heading text-4xl uppercase text-tool-primary text-balance wrap-anywhere sm:text-5xl">
          {live.title}
        </h1>
        <p className="text-lg">{t("waitingForHost")}</p>
      </div>
      <div className="rounded-3xl border border-black/10 bg-card p-4 [&_ul]:justify-center sm:p-6">
        <ParticipantList participants={live.participants} currentParticipantId={participantId} />
      </div>
    </div>
  );
}

interface PlayerQuestionProps {
  live: LiveQuiz;
  countdown: ReturnType<typeof useCountdown>;
  answer: PlayerAnswer | null;
  answerError: AnswerError | null;
  onAnswer: (index: number) => void;
}

export function PlayerQuestion({
  live,
  countdown,
  answer,
  answerError,
  onAnswer,
}: PlayerQuestionProps) {
  const t = useTranslations("quiz.active");
  const { quiz, question } = live;
  if (!question) return null;

  const isTooLate = !answer && (countdown.isExpired || answerError === "tooLate");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex min-h-16 items-center justify-between gap-4">
        <p className="font-medium">
          {t("question", { current: quiz.currentQuestion + 1, total: quiz.questionCount })}
        </p>
        {!countdown.noTimer && (
          <CountdownTimer secondsLeft={countdown.secondsLeft} progress={countdown.progress} />
        )}
      </div>

      <QuestionHeading text={question.text} />

      {isTooLate ? (
        <div className="rounded-3xl border border-black/10 bg-card px-4 py-8 text-center">
          <p className="text-xl font-bold">{t("timeUp")}</p>
          <p className="mt-1">{t("waitingForResults")}</p>
        </div>
      ) : (
        <>
          <AnswerButtons
            options={question.options}
            onSelect={onAnswer}
            selectedIndex={answer?.selectedIndex}
          />
          {answerError === "notSent" && (
            <p role="alert" className="text-center font-medium text-destructive">
              {t("notSent")}
            </p>
          )}
          {answer && (
            <p className="text-center text-lg">
              {answer.status === "saved" ? (
                <>
                  <strong>{t("answered")}</strong> {t("waitingForResults")}
                </>
              ) : (
                t("sending")
              )}
            </p>
          )}
        </>
      )}
    </div>
  );
}

export function PlayerResults({ live, participantId }: { live: LiveQuiz; participantId: string }) {
  const t = useTranslations("quiz.results");
  const { quiz, scoring } = live;
  const result = scoring?.questionResults.find((r) => r.questionIndex === quiz.currentQuestion);
  if (!scoring || !result) return null;

  const own = result.entries.find((e) => e.participantId === participantId);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {quiz.scoringEnabled && (
        <div
          className={`rounded-3xl px-4 py-6 text-center ${
            own?.correct ? "bg-success text-white" : "border border-black/10 bg-card"
          }`}
        >
          <p className="text-2xl font-bold">
            {own ? t(own.correct ? "correct" : "incorrect") : t("noAnswer")}
          </p>
          <p className="tabular-nums">{t("points", { points: own?.score ?? 0 })}</p>
        </div>
      )}

      <div className="space-y-6 rounded-3xl border border-black/10 bg-card p-4 sm:p-6">
        <QuestionHeading text={result.question.text} />
        <AnswerDistribution result={result} selectedIndex={own?.selectedIndex} />
        {!own && !quiz.scoringEnabled && <p>{t("noAnswer")}</p>}
      </div>

      {quiz.scoringEnabled && quiz.leaderboardEnabled && (
        <Leaderboard entries={scoring.leaderboard} currentParticipantId={participantId} />
      )}

      <p className="text-center">{t("waitingForNext")}</p>
    </div>
  );
}

export function PlayerFinished({ live, participantId }: { live: LiveQuiz; participantId: string }) {
  const t = useTranslations("quiz.finished");
  const { quiz, scoring } = live;
  const own = scoring?.leaderboard.find((e) => e.participantId === participantId);
  const hasLeaderboard = quiz.scoringEnabled && quiz.leaderboardEnabled;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <h1 className="text-center font-heading text-4xl uppercase text-tool-primary text-balance sm:text-5xl">
        {t("title")}
      </h1>

      {scoring && hasLeaderboard && <Podium entries={scoring.leaderboard} />}

      {scoring && own && quiz.scoringEnabled && (
        <div className="rounded-3xl bg-tool-primary px-4 py-8 text-center text-white">
          <p>{t("yourScore")}</p>
          <p className="text-4xl font-black tabular-nums">
            {t("totalPoints", { points: own.totalScore })}
          </p>
          {hasLeaderboard && (
            <p className="mt-1">
              {t("yourPlace", { rank: own.rank, total: scoring.leaderboard.length })}
            </p>
          )}
        </div>
      )}

      {scoring && hasLeaderboard && (
        <Leaderboard entries={scoring.leaderboard} currentParticipantId={participantId} />
      )}

      <div className="space-y-4 text-center">
        <p>{t("playAgainHint")}</p>
        <CreateQuizLink>{t("createQuiz")}</CreateQuizLink>
      </div>
    </div>
  );
}
