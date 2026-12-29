"use client";

import { useLocale } from "next-intl";
import { formatExpiry } from "@/lib/format-expiry";

/** Formats the end date of a note in the time zone of the visitor. */
export function useFormatExpiry() {
  const locale = useLocale();
  return (date: string) => formatExpiry(date, locale);
}
