import { useTranslations } from "next-intl";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";

interface ToolNotFoundProps {
  /** Use "div" in an app whose layout already renders the <main> */
  as?: "main" | "div";
}

/** 404 page of a tool app, inside the layout of the current language. */
export function ToolNotFound({ as: Tag = "main" }: ToolNotFoundProps) {
  const t = useTranslations("chrome");

  return (
    <Tag className="mx-auto flex max-w-lg flex-col items-center gap-4 px-6 py-20 text-center">
      <h1 className="font-heading text-4xl uppercase text-tool-primary text-balance sm:text-5xl">
        {t("notFoundTitle")}
      </h1>
      <p>{t("notFoundText")}</p>
      <Button asChild className="mt-2">
        <Link href="/">{t("notFoundHome")}</Link>
      </Button>
    </Tag>
  );
}
