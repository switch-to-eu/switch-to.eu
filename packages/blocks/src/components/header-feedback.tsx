"use client";

import { MessageSquarePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { FeedbackDialog } from "./feedback-dialog";

interface HeaderFeedbackProps {
  toolId: string;
}

/**
 * Floating button, only where the screen is wide enough to leave a free margin
 * beside the content. The footer always has the same Feedback link.
 */
export function HeaderFeedback({ toolId }: HeaderFeedbackProps) {
  const t = useTranslations("feedback");

  return (
    <FeedbackDialog
      toolId={toolId}
      trigger={
        <button
          type="button"
          className="focus-ring fixed bottom-4 right-4 z-50 hidden cursor-pointer items-center justify-center gap-2 rounded-full bg-tool-primary px-4 py-2.5 text-sm font-semibold text-tool-primary-foreground shadow-md transition-opacity hover:opacity-90 2xl:flex print:hidden"
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          {t("triggerButton")}
        </button>
      }
    />
  );
}
