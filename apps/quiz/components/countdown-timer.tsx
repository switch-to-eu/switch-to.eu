"use client";

import { useTranslations } from "next-intl";

interface CountdownTimerProps {
  secondsLeft: number;
  progress: number;
}

const CIRCLE = "M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831";

export function CountdownTimer({ secondsLeft, progress }: CountdownTimerProps) {
  const t = useTranslations("quiz.active");

  return (
    <div
      role="timer"
      aria-label={t("secondsLeft", { count: secondsLeft })}
      className="relative size-16 shrink-0 sm:size-20"
    >
      <svg className="size-full -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
        <path className="text-black/10" d={CIRCLE} fill="none" stroke="currentColor" strokeWidth="3" />
        <path
          className="text-tool-primary"
          d={CIRCLE}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray={`${progress * 100}, 100`}
          style={{ transition: "stroke-dasharray 0.2s linear" }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-2xl font-black tabular-nums sm:text-3xl">
        {secondsLeft}
      </span>
    </div>
  );
}
