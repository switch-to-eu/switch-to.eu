"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { generateEncryptionKey, encryptData } from "@switch-to-eu/db/crypto";
import { buildKeyLink } from "@switch-to-eu/blocks/lib/fragment";

import { getErrorCode } from "@switch-to-eu/rpc/client";
import { orpc } from "@/lib/rpc-client";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import { Switch } from "@switch-to-eu/ui/components/switch";
import { Field, FieldLabel, FieldContent, FieldError } from "@switch-to-eu/ui/components/field";
import { ChoiceGroup } from "@components/choice-group";
import { QuestionListEditor } from "@components/question-list-editor";
import { useHydrated } from "@switch-to-eu/blocks/hooks/use-hydrated";
import { clearDraft, readDraft, saveDraft } from "@/lib/form-draft";
import { encryptQuestion } from "@/lib/question-crypto";
import { newQuestion } from "@/lib/questions";
import { createQuizFormSchema, type QuizFormData } from "@/lib/schemas";
import type { DecryptedQuizData } from "@/lib/interfaces";

const TIMER_OPTIONS = [0, 10, 20, 30, 60];
const EXPIRATION_HOURS = [1, 6, 24, 168, 0];

const EMPTY_FORM: QuizFormData = {
  title: "",
  description: "",
  // A fixed id, because the server renders this question too
  questions: [newQuestion("first-question")],
  timerSeconds: 0,
  expirationHours: 168,
  scoringEnabled: true,
  leaderboardEnabled: true,
};

export function QuizForm() {
  const t = useTranslations("create");
  const v = useTranslations("validation");
  const locale = useLocale();
  const isHydrated = useHydrated();
  const formRef = useRef<HTMLFormElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<"rateLimit" | "failed" | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    subscribe,
    watch,
    formState: { isSubmitted },
  } = useForm<QuizFormData>({
    resolver: zodResolver(
      createQuizFormSchema({
        required: v("required"),
        maxLength: v("maxLength"),
      }),
    ),
    shouldFocusError: false,
    defaultValues: EMPTY_FORM,
  });

  const isLocked = isSubmitting || !isHydrated;
  const createQuiz = useMutation(orpc.quiz.create.mutationOptions());
  const scoringEnabled = watch("scoringEnabled");

  // A reload, the back button or a language switch does not lose the questions
  useEffect(() => {
    const draft = readDraft();
    if (draft) reset(draft);
    return subscribe({
      formState: { values: true },
      callback: ({ values }) => saveDraft(values),
    });
  }, [reset, subscribe]);

  const onSubmit = async (data: QuizFormData) => {
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const encryptionKey = await generateEncryptionKey();
      const quizData: DecryptedQuizData = { title: data.title, description: data.description };

      const { quiz, adminToken } = await createQuiz.mutateAsync({
        encryptedData: await encryptData(quizData, encryptionKey),
        timerSeconds: data.timerSeconds,
        expirationHours: data.expirationHours,
        scoringEnabled: data.scoringEnabled,
        leaderboardEnabled: data.scoringEnabled && data.leaderboardEnabled,
        questions: await Promise.all(
          data.questions.map((question) => encryptQuestion(question, encryptionKey)),
        ),
      });

      clearDraft();
      // The Back button can restore this page from memory, with the button still off
      window.addEventListener(
        "pageshow",
        () => {
          reset(EMPTY_FORM);
          setIsSubmitting(false);
        },
        { once: true },
      );
      window.location.href = buildKeyLink(`/${locale}/quiz/${quiz.id}/admin`, {
        key: encryptionKey,
        token: adminToken,
      });
    } catch (error) {
      setSubmitError(getErrorCode(error) === "TOO_MANY_REQUESTS" ? "rateLimit" : "failed");
      setIsSubmitting(false);
    }
  };

  // The fields in a question are not registered one by one, so find the first error on the page
  const focusFirstError = () => {
    requestAnimationFrame(() => {
      const form = formRef.current;
      const target =
        form?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
        form?.querySelector<HTMLElement>('[role="group"][aria-describedby] input[type="radio"]');
      target?.focus();
    });
  };

  const renderText = (name: Extract<FieldPath<QuizFormData>, "title" | "description">) => (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>{t(`${name}.label`)}</FieldLabel>
          <FieldContent>
            <Input
              {...field}
              // No name: the browser must never put the text in a request itself
              name={undefined}
              id={name}
              aria-invalid={fieldState.invalid}
              aria-describedby={fieldState.invalid ? `${name}-error` : undefined}
              placeholder={t(`${name}.placeholder`)}
              // Text typed before React runs would be lost
              readOnly={!isHydrated}
              disabled={isSubmitting}
            />
            <FieldError id={`${name}-error`} errors={[fieldState.error]} />
          </FieldContent>
        </Field>
      )}
    />
  );

  const renderSwitch = (name: "scoringEnabled" | "leaderboardEnabled", isAvailable = true) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <div className="flex items-start justify-between gap-6">
          <div>
            <FieldLabel htmlFor={name}>{t(`${name}.label`)}</FieldLabel>
            <p id={`${name}-hint`} className="mt-1 text-sm text-muted-foreground">
              {t(isAvailable ? `${name}.hint` : "leaderboardNeedsScoring")}
            </p>
          </div>
          <Switch
            id={name}
            checked={field.value && isAvailable}
            onCheckedChange={field.onChange}
            disabled={isSubmitting || !isAvailable}
            aria-describedby={`${name}-hint`}
          />
        </div>
      )}
    />
  );

  const getExpirationLabel = (hours: number) =>
    hours === 0
      ? t("noExpiration")
      : hours > 24
        ? t("days", { count: hours / 24 })
        : t("hours", { count: hours });

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => void handleSubmit(onSubmit, focusFirstError)(e)}
      className="space-y-10"
    >
      <div className="space-y-4">
        {renderText("title")}
        {renderText("description")}
      </div>

      <div>
        <h2 className="mb-4 font-heading text-3xl uppercase text-tool-primary">{t("questions")}</h2>
        <Controller
          name="questions"
          control={control}
          render={({ field }) => (
            <QuestionListEditor
              questions={field.value}
              onChange={field.onChange}
              showErrors={isSubmitted}
              disabled={isLocked}
            />
          )}
        />
      </div>

      <div>
        <h2 className="mb-4 font-heading text-3xl uppercase text-tool-primary">{t("settings")}</h2>
        <div className="space-y-6 rounded-3xl border border-black/10 bg-card p-4 sm:p-6">
          <Controller
            name="timerSeconds"
            control={control}
            render={({ field }) => (
              <ChoiceGroup
                legend={t("timerPerQuestion")}
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                disabled={isLocked}
                options={TIMER_OPTIONS.map((seconds) => ({
                  value: seconds,
                  label: seconds === 0 ? t("noTimer") : t("seconds", { count: seconds }),
                }))}
              />
            )}
          />
          <Controller
            name="expirationHours"
            control={control}
            render={({ field }) => (
              <div>
                <ChoiceGroup
                  legend={t("expiration")}
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  disabled={isLocked}
                  options={EXPIRATION_HOURS.map((hours) => ({
                    value: hours,
                    label: getExpirationLabel(hours),
                  }))}
                />
                {field.value === 0 && (
                  <p className="mt-2 text-sm text-muted-foreground">{t("noExpirationHint")}</p>
                )}
              </div>
            )}
          />
          {renderSwitch("scoringEnabled")}
          {renderSwitch("leaderboardEnabled", scoringEnabled)}
        </div>
      </div>

      <div className="space-y-4">
        {submitError && (
          <p
            role="alert"
            className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-destructive"
          >
            {t(`error.${submitError}`)}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={isLocked}>
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
          {isSubmitting ? t("creating") : t("createQuiz")}
        </Button>
      </div>
    </form>
  );
}
