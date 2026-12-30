import { Star } from "lucide-react";
import { useLocale } from "next-intl";
import { formatDate } from "@/lib/dates";

interface SlotHeadingProps {
  date: string;
  /** "09:00-10:00", for a poll with start times */
  time?: string;
  count: number;
  isBest: boolean;
  /** "3 can make it", for screen readers */
  countLabel: string;
}

/** The text above one column of the voting grid */
export function SlotHeading({
  date,
  time,
  count,
  isBest,
  countLabel,
}: SlotHeadingProps) {
  const locale = useLocale();

  return (
    <span className="flex flex-col items-center gap-0.5 text-xs font-normal">
      <span className="text-muted-foreground">
        {formatDate(date, locale, { weekday: "short" })}
      </span>
      <span className="text-sm font-semibold whitespace-nowrap text-foreground">
        {formatDate(date, locale, { day: "numeric", month: "short" })}
      </span>
      {time && <span className="whitespace-nowrap tabular-nums">{time}</span>}
      <span className="mt-1 flex items-center gap-1 font-semibold tabular-nums">
        {isBest && (
          <Star
            aria-hidden="true"
            className="size-3.5 fill-tool-primary text-tool-primary"
          />
        )}
        <span aria-hidden="true">{count}</span>
        <span className="sr-only">{countLabel}</span>
      </span>
    </span>
  );
}
