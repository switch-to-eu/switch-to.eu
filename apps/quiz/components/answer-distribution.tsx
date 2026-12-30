"use client";

import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { getOptionLabel } from "@/lib/questions";
import type { QuestionResult } from "@/lib/interfaces";

interface AnswerDistributionProps {
  result: QuestionResult;
  /** The answer of the current player */
  selectedIndex?: number;
}

export function AnswerDistribution({ result, selectedIndex }: AnswerDistributionProps) {
  const t = useTranslations("quiz.results");
  const { question, distribution } = result;
  const total = distribution.reduce((a, b) => a + b, 0);

  return (
    <ul className="space-y-4">
      {question.options.map((option, i) => {
        const count = distribution[i] ?? 0;
        const isCorrect = i === question.correctIndex;
        const isMine = i === selectedIndex;

        return (
          <li key={i} className="flex items-start gap-3">
            <span
              className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                isCorrect ? "bg-success text-white" : "border border-input"
              }`}
              aria-hidden="true"
            >
              {isCorrect ? <Check className="size-4" /> : getOptionLabel(i)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex items-start justify-between gap-4">
                <span className={`min-w-0 wrap-anywhere ${isCorrect ? "font-semibold text-success" : ""}`}>
                  {option}
                  {(isCorrect || isMine) && (
                    <span className="block text-sm font-medium">
                      {[isCorrect && t("correctAnswer"), isMine && t("yourAnswer")]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums">
                  <span aria-hidden="true">{count}</span>
                  <span className="sr-only">{t("answerCount", { count })}</span>
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-black/5" aria-hidden="true">
                <div
                  className={`h-full rounded-full transition-[width] duration-500 ${
                    isCorrect ? "bg-success" : "bg-tool-primary"
                  }`}
                  style={{ width: `${total > 0 ? (count / total) * 100 : 0}%` }}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
