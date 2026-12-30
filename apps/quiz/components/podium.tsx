"use client";

import { useTranslations } from "next-intl";
import { Trophy } from "lucide-react";
import type { LeaderboardEntry } from "@/lib/interfaces";

interface PodiumProps {
  entries: LeaderboardEntry[];
}

/** By rank, so players with the same score stand at the same height */
const STEPS: Record<number, { style: string; label: "first" | "second" | "third" }> = {
  1: { style: "h-36 bg-tool-primary text-white", label: "first" },
  2: { style: "h-28 bg-tool-surface text-tool-surface-foreground", label: "second" },
  3: { style: "h-20 bg-tool-primary/15 text-foreground", label: "third" },
};
const DISPLAY_ORDER = [1, 0, 2]; // 2nd, 1st, 3rd

export function Podium({ entries }: PodiumProps) {
  const t = useTranslations("quiz.finished");
  const top = entries.slice(0, 3).filter((e) => e.totalScore > 0);

  if (top.length === 0) return null;

  return (
    <div className="flex items-end justify-center gap-2 sm:gap-4">
      {DISPLAY_ORDER.map((i) => top[i])
        .filter((entry) => entry !== undefined)
        .map((entry) => {
          const step = STEPS[entry.rank]!;
          return (
            <div
              key={entry.participantId}
              className="flex max-w-40 min-w-0 flex-1 flex-col items-center gap-2 text-center"
            >
              {entry.rank === 1 && <Trophy className="size-8 text-tool-primary" aria-hidden="true" />}
              <p className="line-clamp-2 w-full font-semibold wrap-anywhere">{entry.nickname}</p>
              <p className="text-sm tabular-nums">{t("totalPoints", { points: entry.totalScore })}</p>
              <div
                className={`flex w-full items-center justify-center rounded-t-3xl font-heading text-4xl ${step.style}`}
              >
                {t(step.label)}
              </div>
            </div>
          );
        })}
    </div>
  );
}
