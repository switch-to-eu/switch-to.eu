import { getOptionLabel } from "@/lib/questions";

interface AnswerButtonsProps {
  options: string[];
  onSelect: (index: number) => void;
  /** The answer that the player chose. The other buttons are then switched off. */
  selectedIndex?: number;
}

export function AnswerButtons({ options, onSelect, selectedIndex }: AnswerButtonsProps) {
  const hasAnswered = selectedIndex !== undefined;

  return (
    <div className={`grid grid-cols-1 gap-3 ${options.length >= 4 ? "sm:grid-cols-2" : ""}`}>
      {options.map((option, i) => {
        const isSelected = selectedIndex === i;
        return (
          <button
            key={i}
            type="button"
            data-answer={i}
            // Not `disabled`: the button with focus would lose it
            aria-disabled={hasAnswered}
            aria-pressed={isSelected}
            onClick={() => {
              if (!hasAnswered) onSelect(i);
            }}
            className={`focus-ring flex min-h-16 items-center gap-4 rounded-3xl border px-4 py-3 text-left text-lg font-semibold transition-colors ${
              isSelected
                ? "border-tool-primary bg-tool-primary text-white"
                : hasAnswered
                  ? "border-black/10 bg-transparent text-muted-foreground"
                  : "cursor-pointer border-input bg-card hover:border-tool-primary hover:bg-tool-primary/5"
            }`}
          >
            <span
              className={`flex size-9 shrink-0 items-center justify-center rounded-full text-base font-bold ${
                isSelected ? "bg-white text-tool-primary" : "border border-input"
              }`}
            >
              {getOptionLabel(i)}
            </span>
            <span className="min-w-0 flex-1 wrap-anywhere">{option}</span>
          </button>
        );
      })}
    </div>
  );
}
