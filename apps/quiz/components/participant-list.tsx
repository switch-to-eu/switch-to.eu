"use client";

import { useTranslations } from "next-intl";
import type { ParticipantInfo } from "@/server/db/types";

interface ParticipantListProps {
  participants: ParticipantInfo[];
  currentParticipantId?: string;
}

export function ParticipantList({ participants, currentParticipantId }: ParticipantListProps) {
  const t = useTranslations("quiz.lobby");

  return (
    <section>
      <h2 className="mb-3 font-heading text-2xl uppercase text-tool-primary">
        {t("participants", { count: participants.length })}
      </h2>
      {participants.length === 0 ? (
        <p>{t("noParticipants")}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {participants.map((p) => (
            <li
              key={p.id}
              className={`max-w-full truncate rounded-full border px-3 py-1 text-sm font-medium ${
                p.id === currentParticipantId
                  ? "border-tool-primary bg-tool-primary text-white"
                  : "border-black/10 bg-card"
              }`}
            >
              {p.nickname}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
