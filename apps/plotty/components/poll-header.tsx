import { Calendar, Clock, MapPin, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  SectionCard,
  SectionContent,
  SectionHeader,
} from "@switch-to-eu/blocks/components/section-card";
import type { DecryptedPoll } from "@/lib/interfaces";
import { formatLongDate } from "@/lib/dates";
import { getBestSlots, getPollSlots, isTimedPoll } from "@/lib/slots";
import { formatHours, formatTimeSlotRange } from "@/lib/time-utils";

export function PollInfo({ poll }: { poll: DecryptedPoll }) {
  const t = useTranslations("PollHeader");
  const locale = useLocale();
  const isTimed = isTimedPoll(poll);

  const facts = [
    { icon: MapPin, text: poll.location },
    {
      icon: Calendar,
      text: isTimed
        ? t("timeSlots", { count: getPollSlots(poll).length })
        : t("dates", { count: poll.dates.length }),
    },
    {
      icon: Clock,
      text:
        isTimed && poll.fixedDuration
          ? t("duration", { hours: formatHours(poll.fixedDuration, locale) })
          : undefined,
    },
    {
      icon: Users,
      text: t("responses", { count: poll.participants.length }),
    },
  ];

  return (
    <SectionCard>
      <div className="space-y-3 px-6 py-6">
        <h1 className="font-heading text-3xl text-balance break-words text-tool-primary uppercase sm:text-4xl">
          {poll.title}
        </h1>
        {poll.description && (
          <p className="max-w-[70ch] break-words whitespace-pre-line">
            {poll.description}
          </p>
        )}
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {facts.map(
            ({ icon: Icon, text }, index) =>
              text && (
                <li key={index} className="flex min-w-0 items-center gap-2">
                  <Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-tool-primary"
                  />
                  <span className="min-w-0 break-words">{text}</span>
                </li>
              ),
          )}
        </ul>
      </div>
    </SectionCard>
  );
}

export function BestTimeHighlight({ poll }: { poll: DecryptedPoll }) {
  const t = useTranslations("PollHeader.bestTime");
  const locale = useLocale();
  const { slots, count } = getBestSlots(poll);

  if (poll.participants.length === 0) return null;

  return (
    <SectionCard>
      <SectionHeader
        title={t("title", { count: slots.length })}
        description={
          count > 0
            ? t("description", { count, total: poll.participants.length })
            : undefined
        }
      />
      <SectionContent>
        {count === 0 ? (
          <p>{t("none")}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {slots.map((slot) => (
              <li
                key={slot.id}
                className="rounded-2xl bg-tool-surface/20 px-4 py-2 font-semibold"
              >
                {formatLongDate(slot.date, locale)}
                {slot.startTime &&
                  `, ${formatTimeSlotRange(slot.startTime, poll.fixedDuration ?? 1)}`}
              </li>
            ))}
          </ul>
        )}
      </SectionContent>
    </SectionCard>
  );
}
