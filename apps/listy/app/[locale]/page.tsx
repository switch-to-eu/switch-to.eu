import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { routing } from "@switch-to-eu/i18n/routing";
import { createPageMetadata } from "@switch-to-eu/i18n/seo";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Check, Plus } from "lucide-react";
import { Button } from "@switch-to-eu/ui/components/button";
import { cn } from "@switch-to-eu/ui/lib/utils";
import { Banner } from "@switch-to-eu/blocks/components/banner";
import { Container } from "@switch-to-eu/blocks/components/container";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";
import { hasLocale, useTranslations } from "next-intl";
import { LIST_PRESETS, type ListPreset } from "@/lib/schemas";

export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return createPageMetadata(parent, "", locale);
}

export default function Home() {
  const t = useTranslations("HomePage");

  return (
    <PageLayout as="div" paddingBottomMobile className="gap-6 sm:gap-8">
      <Container noPaddingMobile>
        <Banner
          color="bg-tool-primary"
          shapes={[
            { shape: "tulip", className: "-right-10 -bottom-14 h-52 w-52 sm:h-72 sm:w-72", color: "text-brand-sage", opacity: 0.12 },
            { shape: "circle", className: "-top-10 -left-10 h-28 w-28 sm:h-36 sm:w-36", color: "text-brand-sage", opacity: 0.1 },
          ]}
          className="[&_.animate-shape-float]:animate-none"
          contentClassName="mx-auto max-w-3xl text-center"
        >
          <h1 className="font-heading text-4xl leading-tight text-balance uppercase text-brand-yellow sm:text-5xl md:text-6xl">
            {t("hero.title")}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-pretty text-white">
            {t("hero.description")}
          </p>
          <Button asChild size="lg" className="mt-8 bg-white px-8 text-tool-primary hover:bg-brand-sage">
            <Link href="/create">
              <Plus aria-hidden="true" />
              {t("hero.cta")}
            </Link>
          </Button>
        </Banner>
      </Container>

      <Container>
        <div className="grid gap-4 md:grid-cols-3 md:gap-6">
          {LIST_PRESETS.map((preset) => (
            <ExampleList key={preset} preset={preset} />
          ))}
        </div>
      </Container>
    </PageLayout>
  );
}

type RowKey = "a" | "b" | "c";

/** Which rows of an example are done, and who claimed them. */
const EXAMPLE_DONE: Record<ListPreset, RowKey[]> = {
  plain: ["a", "b"],
  shopping: ["a"],
  potluck: [],
};
const EXAMPLE_CATEGORIES = { a: "produce", b: "dairy", c: "dairy" } as const;

function ExampleList({ preset }: { preset: ListPreset }) {
  const t = useTranslations("HomePage.examples");
  const presetT = useTranslations("CreatePage.presets");
  const listT = useTranslations("ListPage");

  return (
    <section className="flex flex-col rounded-3xl border border-black/10 bg-card p-5 sm:p-6">
      <h2 className="font-heading text-3xl uppercase text-tool-primary">
        {presetT(`${preset}.title`)}
      </h2>
      <p className="text-sm text-muted-foreground">{presetT(`${preset}.description`)}</p>

      <ul className="mt-4 mb-6 divide-y divide-black/10 border-y border-black/10">
        {(["a", "b", "c"] as const).map((row) => {
          const isDone = EXAMPLE_DONE[preset].includes(row);
          return (
            <li key={row} className="flex min-h-12 items-center gap-3 py-2 text-sm">
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-[5px] border-2 border-input",
                  isDone && "border-tool-primary bg-tool-primary text-white",
                )}
              >
                {isDone && <Check className="size-3.5" />}
              </span>
              <span className={cn("flex-1", isDone && "text-muted-foreground line-through")}>
                {t(`${preset}.rows.${row}`)}
              </span>
              {preset === "shopping" && (
                <span className="text-xs text-muted-foreground">
                  {listT(`categories.${EXAMPLE_CATEGORIES[row]}`)}
                </span>
              )}
              {preset === "potluck" && row !== "c" && (
                <span className="rounded-xl bg-tool-surface/50 px-2.5 py-0.5 text-xs font-medium text-tool-primary">
                  {listT("claimedBy", { name: t(`potluck.names.${row}`) })}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <Button
        asChild
        variant="outline"
        className="mt-auto h-auto min-h-(--control-height) border-tool-primary text-center whitespace-normal text-tool-primary"
      >
        <Link href={{ pathname: "/create", query: { type: preset } }}>{t(`${preset}.cta`)}</Link>
      </Button>
    </section>
  );
}
