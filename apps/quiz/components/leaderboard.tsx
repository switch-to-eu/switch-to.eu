"use client";

import { useTranslations } from "next-intl";
import type { LeaderboardEntry } from "@/lib/interfaces";

const MAX_ENTRIES = 10;

interface LeaderboardProps {
  entries: LeaderboardEntry[];
  currentParticipantId?: string;
  /** Show everyone, for the host */
  showAll?: boolean;
}

export function Leaderboard({ entries, currentParticipantId, showAll }: LeaderboardProps) {
  const t = useTranslations("quiz.leaderboard");
  const top = showAll ? entries : entries.slice(0, MAX_ENTRIES);
  const own = entries.find((e) => e.participantId === currentParticipantId);
  const isOwnBelowTop = !!own && !top.includes(own);

  const renderRow = (entry: LeaderboardEntry, isSeparate = false) => {
    const isOwn = entry === own;
    return (
      <li
        key={entry.participantId}
        aria-current={isOwn || undefined}
        className={`flex items-center gap-3 px-4 py-3 sm:px-6 ${isOwn ? "bg-tool-primary/10 font-bold" : ""} ${
          isSeparate ? "border-t-4 border-double border-black/20" : ""
        }`}
      >
        <span className="w-8 shrink-0 font-bold tabular-nums">
          <span className="sr-only">{t("rank")} </span>
          {entry.rank}
        </span>
        <span className="flex min-w-0 flex-1 gap-1">
          <span className="truncate">{entry.nickname}</span>
          {isOwn && <span className="shrink-0">({t("you")})</span>}
        </span>
        <span className="shrink-0 whitespace-nowrap tabular-nums">
          {t("points", { points: entry.totalScore })}
        </span>
      </li>
    );
  };

  return (
    <section className="overflow-hidden rounded-3xl border border-black/10 bg-card">
      <h2 className="border-b border-black/10 px-4 py-4 font-heading text-2xl uppercase text-tool-primary sm:px-6">
        {t("title")}
      </h2>
      <ol className="divide-y divide-black/10">
        {top.map((entry) => renderRow(entry))}
        {isOwnBelowTop && renderRow(own, true)}
      </ol>
    </section>
  );
}
