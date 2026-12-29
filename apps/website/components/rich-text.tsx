import { getLocale } from "next-intl/server";
import { renderMarkdown } from "@/lib/markdown";
import type { Locale } from "@/lib/content/types";

interface RichTextProps {
  /** Markdown source. */
  data: string | null | undefined;
  className?: string;
  /**
   * `locales` of the document. When the current locale is not in it, the text
   * is English, and the wrapper says so to screen readers.
   */
  locales?: Locale[];
  /** Kept for call-site compatibility; the wrapper div is always rendered. */
  disableContainer?: boolean;
}

/** Renders markdown content from /content as HTML (server component). */
export async function RichText({ data, className, locales }: RichTextProps) {
  if (!data) return null;
  const locale = await getLocale();
  return (
    <div
      className={className}
      lang={locales && !locales.includes(locale) ? "en" : undefined}
      dangerouslySetInnerHTML={{ __html: renderMarkdown(data, locale) }}
    />
  );
}
