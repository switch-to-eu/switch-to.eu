"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { useRouter } from "@switch-to-eu/i18n/navigation";

import { orpc } from "@/lib/rpc-client";
import { decryptQuestion } from "@/lib/question-crypto";
import { useFragment } from "@switch-to-eu/blocks/hooks/use-fragment";
import { buildKeyLink } from "@switch-to-eu/blocks/lib/fragment";
import { useHostActions } from "@hooks/use-host-actions";
import { useLiveQuiz } from "@hooks/use-live-quiz";
import { useScrollToTop } from "@hooks/use-scroll-to-top";
import { ConfirmButton } from "@components/confirm-button";
import { CopyButton } from "@components/copy-button";
import { DraftPanel } from "@components/draft-panel";
import { ErrorMessage, Loading, ReconnectingNotice } from "@components/game-message";
import { HostFinished, HostLobby, HostQuestion, HostResults } from "@components/host-screens";

interface HostProps {
  quizId: string;
  encryptionKey: string;
  adminToken: string;
}

function Host({ quizId, encryptionKey, adminToken }: HostProps) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const router = useRouter();
  const { result, isReconnecting } = useLiveQuiz(quizId, encryptionKey);
  const live = result.status === "ready" ? result.live : null;
  const { run, error, isDenied, deny, isBusy } = useHostActions(live?.quiz.version);
  const [isDeleted, setIsDeleted] = useState(false);

  const openLobby = useMutation(orpc.quiz.openLobby.mutationOptions());
  const closeLobby = useMutation(orpc.quiz.closeLobby.mutationOptions());
  const startQuiz = useMutation(orpc.quiz.startQuiz.mutationOptions());
  const showResults = useMutation(orpc.quiz.showResults.mutationOptions());
  const nextQuestion = useMutation(orpc.quiz.nextQuestion.mutationOptions());
  const finishQuiz = useMutation(orpc.quiz.finishQuiz.mutationOptions());
  const deleteQuiz = useMutation(orpc.quiz.delete.mutationOptions());
  const resetQuiz = useMutation(orpc.quiz.resetQuiz.mutationOptions());
  const getQuestions = useMutation(orpc.quiz.getQuestions.mutationOptions());

  const title = live?.title;
  useEffect(() => {
    if (title) document.title = `${title} | Quiz`;
  }, [title]);

  useScrollToTop(`${live?.quiz.state}-${live?.quiz.currentQuestion}`);

  const host = { quizId, adminToken };

  const handleDelete = async () => {
    const isDone = await run(() => deleteQuiz.mutateAsync(host));
    if (isDone) {
      setIsDeleted(true);
      router.push("/");
    }
    return isDone;
  };

  const getCorrectIndex = async () => {
    let correctIndex: number | null = null;
    const reveal = async () => {
      const { questions } = await getQuestions.mutateAsync(host);
      const question = questions.find((q) => q.index === live?.quiz.currentQuestion);
      if (question) correctIndex = (await decryptQuestion(question, encryptionKey)).correctIndex;
    };
    await run(reveal, { changesQuiz: false });
    return correctIndex;
  };

  if (isDenied) return <ErrorMessage reason="accessDenied" />;
  if (isDeleted) return <Loading />;
  if (result.status === "loading") {
    return (
      <>
        {isReconnecting && <ReconnectingNotice />}
        <Loading />
      </>
    );
  }
  if (!live)
    return <ErrorMessage reason={result.status === "decryption" ? "decryption" : "notFound"} />;

  const { state, version, currentQuestion } = live.quiz;
  const errorText = error && t(`error.${error}`);
  const screen = { live, isBusy, error: errorText };
  const pageUrl = `${window.location.origin}/${locale}/quiz/${quizId}`;

  return (
    <div
      data-quiz-state={state}
      className={`mx-auto space-y-6 ${state === "draft" ? "max-w-3xl" : "max-w-5xl"}`}
    >
      {isReconnecting && <ReconnectingNotice />}

      {(state === "draft" || state === "lobby") && (
        <h1 className="font-heading text-4xl uppercase text-tool-primary text-balance wrap-anywhere sm:text-5xl">
          {live.title}
        </h1>
      )}

      {errorText && (
        <p
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-destructive"
        >
          {errorText}
        </p>
      )}

      {state === "draft" && (
        <>
          <div className="flex flex-col gap-4 rounded-3xl border border-black/10 bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <p>{t("hostLinkHint")}</p>
            <CopyButton
              text={buildKeyLink(`${pageUrl}/admin`, { key: encryptionKey, token: adminToken })}
              label={t("copyHostLink")}
            />
          </div>
          <DraftPanel
            {...host}
            encryptionKey={encryptionKey}
            version={version}
            isBusy={isBusy}
            onOpenLobby={() => run(() => openLobby.mutateAsync(host))}
            onDenied={deny}
          />
        </>
      )}
      {state === "lobby" && (
        <HostLobby
          {...screen}
          shareUrl={buildKeyLink(pageUrl, { key: encryptionKey })}
          onStart={() => run(() => startQuiz.mutateAsync(host))}
          onBackToEditing={() => run(() => closeLobby.mutateAsync(host))}
        />
      )}
      {state === "active" && (
        <HostQuestion
          key={currentQuestion}
          {...screen}
          onShowResults={() => run(() => showResults.mutateAsync(host))}
          getCorrectIndex={getCorrectIndex}
        />
      )}
      {state === "results" && (
        <HostResults
          {...screen}
          onNext={() => run(() => nextQuestion.mutateAsync(host))}
          onFinish={() => run(() => finishQuiz.mutateAsync(host))}
        />
      )}
      {state === "finished" && (
        <HostFinished {...screen} onReset={() => run(() => resetQuiz.mutateAsync(host))} />
      )}

      <div className="pt-6 text-center">
        <ConfirmButton
          variant="ghost"
          className="text-destructive"
          title={t("deleteTitle")}
          description={t("deleteConfirm")}
          confirmLabel={t("deleteQuiz")}
          cancelLabel={t("cancel")}
          onConfirm={handleDelete}
          error={errorText}
        >
          <Trash2 aria-hidden="true" />
          {t("deleteQuiz")}
        </ConfirmButton>
      </div>
    </div>
  );
}

export default function QuizAdminPage() {
  const { id } = useParams<{ id: string }>();
  const { ready, params } = useFragment();

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:py-10">
      {!ready ? (
        <Loading />
      ) : params.key && params.token ? (
        <Host
          // A corrected link in the same tab starts again
          key={`${params.key} ${params.token}`}
          quizId={id}
          encryptionKey={params.key}
          adminToken={params.token}
        />
      ) : (
        <ErrorMessage reason="hostLink" />
      )}
    </main>
  );
}
