"use client";

import { ArrowDown, ArrowUp, Check, Copy, GripVertical, Plus, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { DraggableAttributes, DraggableSyntheticListeners } from "@dnd-kit/core";
import { Input } from "@switch-to-eu/ui/components/input";
import { Button } from "@switch-to-eu/ui/components/button";
import { FieldError } from "@switch-to-eu/ui/components/field";
import { NO_ANSWER_KEY, type EditableQuestion } from "@/lib/interfaces";
import { MAX_OPTIONS, MIN_OPTIONS } from "@/lib/limits";
import { getOptionLabel, getQuestionProblems } from "@/lib/questions";

const MAX_QUESTION_LENGTH = 500;
const MAX_OPTION_LENGTH = 200;
const ICON_BUTTON = "size-11 text-muted-foreground sm:size-9";

interface QuestionEditorProps {
  index: number;
  count: number;
  question: EditableQuestion;
  onChange: (question: EditableQuestion) => void;
  onRemove: () => void;
  onDuplicate: () => void;
  onMove: (to: number) => void;
  canDuplicate: boolean;
  showErrors: boolean;
  dragHandleProps: {
    attributes: DraggableAttributes;
    listeners: DraggableSyntheticListeners;
  };
}

export function QuestionEditor({
  index,
  count,
  question,
  onChange,
  onRemove,
  onDuplicate,
  onMove,
  canDuplicate,
  showErrors,
  dragHandleProps,
}: QuestionEditorProps) {
  const t = useTranslations("create");
  const number = index + 1;
  const { id, text, options, correctIndex } = question;

  const problems = getQuestionProblems(question);
  const textError = showErrors && problems.text ? t("fillQuestionText") : null;
  const optionsError = showErrors
    ? problems.options.includes(true)
      ? t("fillAllOptions")
      : problems.correctAnswer
        ? t("chooseCorrectAnswer")
        : null
    : null;
  const textErrorId = `${id}-text-error`;
  const optionsErrorId = `${id}-options-error`;

  const handleRemoveOption = (removed: number) => {
    onChange({
      ...question,
      options: options.filter((_, i) => i !== removed),
      correctIndex:
        removed === correctIndex
          ? NO_ANSWER_KEY
          : removed < correctIndex
            ? correctIndex - 1
            : correctIndex,
    });
  };

  return (
    <section
      aria-label={t("questionNumber", { number })}
      data-question-id={id}
      className="space-y-4 rounded-3xl border border-black/10 bg-card p-4 sm:p-6"
    >
      <div className="flex items-center">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={`${ICON_BUTTON} -ml-2 cursor-grab touch-none`}
          {...dragHandleProps.attributes}
          {...dragHandleProps.listeners}
          aria-label={t("dragQuestion", { number })}
        >
          <GripVertical aria-hidden="true" />
        </Button>
        <span className="mr-auto text-sm font-medium" aria-hidden="true">
          {t("questionNumber", { number })}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={ICON_BUTTON}
          data-move="up"
          disabled={index === 0}
          onClick={() => onMove(index - 1)}
          aria-label={t("moveUp", { number })}
        >
          <ArrowUp aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={ICON_BUTTON}
          data-move="down"
          disabled={index === count - 1}
          onClick={() => onMove(index + 1)}
          aria-label={t("moveDown", { number })}
        >
          <ArrowDown aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={ICON_BUTTON}
          disabled={!canDuplicate}
          onClick={onDuplicate}
          aria-label={t("duplicateQuestion", { number })}
        >
          <Copy aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={`${ICON_BUTTON} hover:text-destructive`}
          disabled={count === 1}
          onClick={onRemove}
          aria-label={t("removeQuestion", { number })}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>

      <div>
        <Input
          data-question-text
          value={text}
          onChange={(e) => onChange({ ...question, text: e.target.value })}
          maxLength={MAX_QUESTION_LENGTH}
          placeholder={t("questionPlaceholder")}
          aria-label={t("questionNumber", { number })}
          aria-invalid={!!textError}
          aria-describedby={textError ? textErrorId : undefined}
        />
        {textError && (
          <FieldError id={textErrorId} className="mt-1">
            {textError}
          </FieldError>
        )}
      </div>

      <div
        role="group"
        aria-label={t("optionsOf", { number })}
        aria-describedby={optionsError ? optionsErrorId : undefined}
      >
        <p className="mb-2 text-sm text-muted-foreground">{t("correctAnswerHint")}</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {options.map((option, i) => {
            const letter = getOptionLabel(i);
            const isCorrect = correctIndex === i;
            const isInvalid = showErrors && !!problems.options[i];
            return (
              <div
                key={i}
                className={`flex items-center rounded-2xl border ${
                  isInvalid
                    ? "border-destructive"
                    : isCorrect
                      ? "border-success bg-success/10"
                      : "border-input"
                }`}
              >
                <label className="flex size-12 shrink-0 cursor-pointer items-center justify-center">
                  <input
                    type="radio"
                    name={`${id}-correct`}
                    checked={isCorrect}
                    onChange={() => onChange({ ...question, correctIndex: i })}
                    aria-label={t("markCorrect", { letter })}
                    className="peer sr-only"
                  />
                  <span className="flex size-8 items-center justify-center rounded-full border border-input text-sm font-bold transition-colors hover:bg-black/5 peer-checked:border-success peer-checked:bg-success peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tool-primary">
                    {isCorrect ? <Check className="size-4" aria-hidden="true" /> : letter}
                  </span>
                </label>
                <Input
                  value={option}
                  onChange={(e) =>
                    onChange({
                      ...question,
                      options: options.map((o, j) => (j === i ? e.target.value : o)),
                    })
                  }
                  maxLength={MAX_OPTION_LENGTH}
                  placeholder={t("optionPlaceholder", { letter })}
                  aria-label={t("optionLabel", { number, letter })}
                  aria-invalid={isInvalid}
                  className="border-0 bg-transparent px-2 shadow-none"
                />
                {options.length > MIN_OPTIONS && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveOption(i)}
                    aria-label={t("removeOption", { letter })}
                    className={`${ICON_BUTTON} mx-1`}
                  >
                    <X aria-hidden="true" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
        {optionsError && (
          <FieldError id={optionsErrorId} className="mt-2">
            {optionsError}
          </FieldError>
        )}
      </div>

      {options.length < MAX_OPTIONS && (
        <Button
          type="button"
          variant="ghost"
          onClick={() => onChange({ ...question, options: [...options, ""] })}
        >
          <Plus aria-hidden="true" />
          {t("addOption")}
        </Button>
      )}
    </section>
  );
}
