import { useTranslations } from "next-intl";
import { PollPage } from "@components/poll-page";
import { SectionCard } from "@switch-to-eu/blocks/components/section-card";
import { Skeleton } from "@switch-to-eu/ui/components/skeleton";

export function PollLoading() {
  const t = useTranslations("PollLoading");

  return (
    <PollPage>
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <SectionCard>
        <div className="space-y-4 p-6">
          <Skeleton className="h-9 w-64 max-w-full" />
          <Skeleton className="h-4 w-48 max-w-full" />
        </div>
      </SectionCard>
      <SectionCard>
        <div className="space-y-4 p-6">
          <Skeleton className="h-7 w-56 max-w-full" />
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </SectionCard>
    </PollPage>
  );
}
