import { locales, type Locale } from "@switch-to-eu/i18n/routing";
import { findService } from "@/lib/content/loader";
import { getTranslations } from "next-intl/server";
import { serviceToMarkdown } from "@/lib/llm-content";
import type { PriceTranslator } from "@/lib/pricing";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string; slug: string }> }
) {
  const { locale, slug } = await params;

  if (!locales.includes(locale as Locale)) {
    return new Response("Not found", { status: 404 });
  }

  const service = findService(slug, locale);
  if (!service) {
    return new Response("Service not found", { status: 404 });
  }

  const tPrice = (await getTranslations({
    locale: locale as Locale,
    namespace: "price",
  })) as unknown as PriceTranslator;

  return new Response(serviceToMarkdown(service, locale, tPrice), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
