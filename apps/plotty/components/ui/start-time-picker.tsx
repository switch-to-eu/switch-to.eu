import { useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import { Label } from "@switch-to-eu/ui/components/label";
import { cn } from "@switch-to-eu/ui/lib/utils";
import { formatTimeSlotRange } from "@/lib/time-utils";

const QUICK_TIMES = Array.from(
  { length: 12 },
  (_, i) => `${String(i + 9).padStart(2, "0")}:00`,
);

interface StartTimePickerProps {
  /** Start times, such as "09:00" */
  value: string[];
  // eslint-disable-next-line no-unused-vars
  onChange: (times: string[]) => void;
  /** In hours */
  duration: number;
}

export function StartTimePicker({
  value,
  onChange,
  duration,
}: StartTimePickerProps) {
  const t = useTranslations("PollForm.times");
  const [customTime, setCustomTime] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);

  const toggle = (time: string) =>
    onChange(
      value.includes(time)
        ? value.filter((v) => v !== time)
        : [...value, time].sort(),
    );

  const addCustomTime = () => {
    if (!customTime) return;
    if (!value.includes(customTime)) toggle(customTime);
    setCustomTime("");
  };

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">
          {t("startTimes")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {QUICK_TIMES.map((time) => {
            const isSelected = value.includes(time);
            return (
              <button
                key={time}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggle(time)}
                className={cn(
                  "focus-ring flex h-(--control-height) cursor-pointer items-center gap-1.5 rounded-full border px-4 text-sm tabular-nums",
                  isSelected
                    ? "border-tool-primary bg-tool-primary text-white"
                    : "border-input bg-card hover:bg-black/5",
                )}
              >
                {isSelected && <Check aria-hidden="true" className="size-4" />}
                {time}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div>
        <Label htmlFor="custom-time" className="mb-2">
          {t("otherTime")}
        </Label>
        <div className="flex gap-2">
          <Input
            id="custom-time"
            type="time"
            value={customTime}
            onChange={(e) => setCustomTime(e.target.value)}
            onKeyDown={(e) => {
              // Enter would submit the poll
              if (e.key !== "Enter") return;
              e.preventDefault();
              addCustomTime();
            }}
            className="w-36"
          />
          <Button type="button" variant="secondary" onClick={addCustomTime}>
            <Plus />
            {t("add")}
          </Button>
        </div>
      </div>

      {value.length > 0 && (
        <div>
          <h3
            ref={headingRef}
            tabIndex={-1}
            className="mb-2 font-sans text-sm font-semibold outline-none"
          >
            {t("chosen")}
          </h3>
          <ul className="flex flex-wrap gap-2">
            {value.map((time) => (
              <li key={time}>
                <RemovePill
                  text={formatTimeSlotRange(time, duration)}
                  label={t("remove", { time })}
                  onRemove={() => {
                    toggle(time);
                    headingRef.current?.focus();
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** A chosen date or time. A press removes it. */
export function RemovePill({
  text,
  label,
  onRemove,
}: {
  text: string;
  label: string;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className="focus-ring flex h-(--control-height) cursor-pointer items-center gap-2 rounded-full border border-black/10 bg-tool-surface/20 pr-3 pl-4 text-sm font-medium whitespace-nowrap tabular-nums hover:bg-tool-surface/40"
    >
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{label}</span>
      <X aria-hidden="true" className="size-4" />
    </button>
  );
}
