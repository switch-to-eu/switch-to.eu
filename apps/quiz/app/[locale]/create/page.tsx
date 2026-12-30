import { useTranslations } from "next-intl";
import { QuizForm } from "@components/quiz-form";

export default function CreateQuizPage() {
  const t = useTranslations("create");

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <h1 className="mb-6 font-heading text-4xl uppercase text-tool-primary sm:text-5xl">
        {t("heading")}
      </h1>
      <QuizForm />
    </main>
  );
}
