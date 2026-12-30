import { WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@switch-to-eu/ui/components/button";

export function OfflineNotice({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("ErrorStates");

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 border border-warning/30 bg-warning/10 px-6 py-2 text-sm text-warning sm:rounded-2xl"
    >
      <WifiOff aria-hidden="true" className="size-4 shrink-0" />
      <span className="flex-1">{t("offline")}</span>
      <Button variant="ghost" size="sm" onClick={onRetry} className="max-md:h-11">
        {t("tryAgain")}
      </Button>
    </div>
  );
}
