import type { Price, PriceModel } from "@/lib/content/types";

/**
 * Format a structured price (from data.yml) for a locale.
 *
 * The numbers come from data.yml and are the same in every language. The
 * words ("Free", "/month", "per user") come from the `price` messages in
 * `packages/i18n/messages/website/<locale>.json`. Get the translator with
 * `getTranslations("price")` (or `getTranslations({ locale, namespace: "price" })`).
 */

/** The `price` message keys this file uses. */
type PriceKey =
  | "free"
  | "from"
  | "withNote"
  | "per.user"
  | "per.seat"
  | "period.month"
  | "period.year"
  | "period.once"
  | "model.custom"
  | "model.perSeat"
  | "model.perDeployment"
  | "model.perMessage";

// eslint-disable-next-line no-unused-vars
export type PriceTranslator = (key: PriceKey, values?: Record<string, string>) => string;

const MODEL_KEY: Record<PriceModel, PriceKey> = {
  custom: "model.custom",
  "per-seat": "model.perSeat",
  "per-deployment": "model.perDeployment",
  "per-message": "model.perMessage",
};

/** True when the price is free (`amount: 0`). */
export function isFree(price: Price | null | undefined): boolean {
  return price?.amount === 0;
}

/** True when the price is a paid amount, not free and not "custom". */
export function isPaid(price: Price | null | undefined): boolean {
  return typeof price?.amount === "number" && price.amount > 0;
}

/** `pt` alone means Brazil to Intl ("€ 3,99"). The site uses European Portuguese. */
const NUMBER_LOCALE: Record<string, string> = { pt: "pt-PT" };

function formatAmount(amount: number, currency: string, locale: string): string {
  const text = new Intl.NumberFormat(NUMBER_LOCALE[locale] ?? locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  // House style writes "€3,99", not "€ 3,99", when the symbol comes first.
  return text.replace(/^([€$£])\s/u, "$1");
}

/**
 * The price as text, e.g. "Free", "€3.99/month", "3,99 €/mês",
 * "From $7/user/month" or "Custom pricing". Returns "" for an empty price.
 */
export function formatPrice(
  price: Price | null | undefined,
  locale: string,
  t: PriceTranslator,
  note?: string | null,
): string {
  if (!price) return note ?? "";
  let text = "";
  if (price.amount === 0) {
    text = t("free");
  } else if (typeof price.amount === "number") {
    text = formatAmount(price.amount, price.currency ?? "EUR", locale);
    if (price.per) text = t(`per.${price.per}`, { price: text });
    if (price.period) text = t(`period.${price.period}`, { price: text });
    if (price.from) text = t("from", { price: text });
  } else if (price.model) {
    text = t(MODEL_KEY[price.model]);
  }
  if (note) text = text ? t("withNote", { price: text, note }) : note;
  return text;
}
