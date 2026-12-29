import { Check, X } from "lucide-react";
import { cn } from "@switch-to-eu/ui/lib/utils";
import type { Answer } from "@/lib/slots";

const styles: Record<Answer, string> = {
  yes: "bg-success text-white",
  no: "bg-black/5 text-muted-foreground",
  unanswered: "border-2 border-dashed border-input bg-white",
};

/** The circle for one answer. Decorative: give the cell or button its own text. */
export function AnswerMark({
  answer,
  className,
}: {
  answer: Answer;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-7 items-center justify-center rounded-full",
        styles[answer],
        className,
      )}
    >
      {answer === "yes" && <Check className="size-4" strokeWidth={3} />}
      {answer === "no" && <X className="size-3.5" />}
    </span>
  );
}
