import { useTranslations } from "next-intl";
import { ListForm } from "@components/list-form";
import { LIST_PRESETS, type ListPreset } from "@/lib/schemas";

interface CreateListPageProps {
  searchParams: Promise<{ type?: string | string[] }>;
}

export default async function CreateListPage({ searchParams }: CreateListPageProps) {
  const { type } = await searchParams;
  const preset = LIST_PRESETS.find((p) => p === type) ?? "plain";

  return <CreateList preset={preset} />;
}

function CreateList({ preset }: { preset: ListPreset }) {
  const t = useTranslations("CreatePage");

  return (
    <div className="mx-auto max-w-2xl px-3 py-6 sm:px-6 sm:py-10">
      <h1 className="mb-6 font-heading text-4xl uppercase text-tool-primary sm:text-5xl">
        {t("title")}
      </h1>
      <div className="rounded-3xl border border-black/10 bg-card p-5 sm:p-8">
        {/* The key makes the form start again when the type in the address changes */}
        <ListForm key={preset} preset={preset} />
      </div>
    </div>
  );
}
