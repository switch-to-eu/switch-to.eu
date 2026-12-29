"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { getAnswerTo } from "@/lib/player-answer";
import { useFragment } from "@switch-to-eu/blocks/hooks/use-fragment";
import { useCountdown } from "@hooks/use-countdown";
import { useLiveQuiz } from "@hooks/use-live-quiz";
import { useScrollToTop } from "@hooks/use-scroll-to-top";
import { usePlayerSession } from "@hooks/use-player-session";
import { ErrorMessage, Loading, ReconnectingNotice } from "@components/game-message";
import {
  JoinForm,
  NotJoined,
  PlayerFinished,
  PlayerLobby,
  PlayerQuestion,
  PlayerResults,
} from "@components/player-screens";

function Player({ quizId, encryptionKey }: { quizId: string; encryptionKey: string }) {
  const t = useTranslations("quiz");
  const { result, isReconnecting } = useLiveQuiz(quizId, encryptionKey);
  const live = result.status === "ready" ? result.live : null;

  const player = usePlayerSession(quizId, encryptionKey, live?.participants);
  const [nickname, setNickname] = useState("");

  const countdown = useCountdown({
    startedAt: live?.question?.startedAt ?? "",
    timerSeconds: live?.question?.timerSeconds ?? 0,
    clockOffset: live?.clockOffset ?? 0,
    enabled: !!live?.question,
  });

  const title = live?.title;
  useEffect(() => {
    if (title) document.title = `${title} | Quiz`;
  }, [title]);

  const state = live?.quiz.state;
  const questionIndex = live?.quiz.currentQuestion;
  const { answer, error: answerError } = getAnswerTo(questionIndex, player.answer);
  const participantId = player.session?.participantId;
  useScrollToTop(`${state}-${questionIndex}`);

  /** For screen readers. The countdown is not in here, only two moments of it. */
  const getAnnouncement = (): string => {
    if (!live || !participantId) return "";
    if (live.question) {
      if (answer) return answer.status === "saved" ? t("active.answered") : "";
      if (countdown.isExpired) return t("active.timeUp");
      const { timerSeconds } = live.question;
      const threshold = [5, 10].find((s) => countdown.secondsLeft <= s && timerSeconds > s);
      if (threshold && !countdown.noTimer) return t("active.secondsLeft", { count: threshold });
      return `${t("active.question", {
        current: live.quiz.currentQuestion + 1,
        total: live.quiz.questionCount,
      })}. ${live.question.text}`;
    }
    if (state === "results" && live.scoring) {
      const own = live.scoring.questionResults
        .find((r) => r.questionIndex === questionIndex)
        ?.entries.find((e) => e.participantId === participantId);
      if (!live.quiz.scoringEnabled) return t("results.title");
      if (!own) return t("results.noAnswer");
      return `${t(own.correct ? "results.correct" : "results.incorrect")}. ${t("results.points", { points: own.score })}`;
    }
    return state === "finished" ? t("finished.title") : "";
  };

  const renderScreen = () => {
    if (result.status === "notFound" || result.status === "decryption") {
      return <ErrorMessage reason={result.status} />;
    }
    if (!live || player.session === undefined) return <Loading />;

    if (!participantId) {
      if (state === "lobby") {
        return (
          <JoinForm
            title={live.title}
            nickname={nickname}
            onNicknameChange={setNickname}
            onJoin={player.join}
          />
        );
      }
      return <NotJoined state={state === "draft" || state === "finished" ? state : "active"} />;
    }

    switch (state) {
      case "active":
        return (
          <PlayerQuestion
            live={live}
            countdown={countdown}
            answer={answer}
            answerError={answerError}
            onAnswer={(index) => void player.submitAnswer(live.quiz.currentQuestion, index)}
          />
        );
      case "results":
        return <PlayerResults live={live} participantId={participantId} />;
      case "finished":
        return <PlayerFinished live={live} participantId={participantId} />;
      default:
        return <PlayerLobby live={live} participantId={participantId} />;
    }
  };

  return (
    <main data-quiz-state={state} className="mx-auto max-w-7xl px-4 py-6 sm:py-10">
      <p role="status" className="sr-only">
        {getAnnouncement()}
      </p>
      {isReconnecting && <ReconnectingNotice />}
      {renderScreen()}
    </main>
  );
}

export default function QuizParticipantPage() {
  const { id } = useParams<{ id: string }>();
  const { ready, params } = useFragment();

  if (ready && params.key) {
    // A corrected link in the same tab starts again with the new key
    return <Player key={params.key} quizId={id} encryptionKey={params.key} />;
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:py-10">
      {ready ? <ErrorMessage reason="missingKey" /> : <Loading />}
    </main>
  );
}
