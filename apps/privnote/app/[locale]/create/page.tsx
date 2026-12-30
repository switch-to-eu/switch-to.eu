import type { Metadata, ResolvingMetadata } from "next";
import { hasLocale, useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { CreateNoteForm } from "@components/create-note-form";
import { NoteCard, NoteScreen } from "@components/note-screen";
import { routing } from "@switch-to-eu/i18n/routing";
import { createPageMetadata } from "@switch-to-eu/i18n/seo";

export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "layout.pages.create" });
  return createPageMetadata(parent, "create", locale, {
    title: t("title"),
    description: t("description"),
  });
}

export default function CreatePage() {
  const t = useTranslations("CreatePage");

  return (
    <NoteScreen title={t("title")} description={t("description")}>
      <NoteCard>
        <CreateNoteForm />
      </NoteCard>
    </NoteScreen>
  );
}
