import { routing, type Locale } from "@switch-to-eu/i18n/routing";
import { getTranslations } from "next-intl/server";
import {
  LanguageSwitchBanner,
  type LanguageBannerText,
} from "./LanguageSwitchBanner";

const KEYS = ["label", "message", "action", "close"] as const;

/**
 * Sends the banner text of every locale to the browser. The banner speaks the
 * suggested language, and the page only has the messages of its own language.
 */
export async function LanguageBanner() {
  const entries = await Promise.all(
    routing.locales.map(async (locale) => {
      const t = await getTranslations({ locale, namespace: "languageBanner" });
      // next-intl only logs a missing message. Stop the build instead.
      const missing = KEYS.filter((key) => !t.has(key));
      if (missing.length > 0) {
        throw new Error(
          `Locale "${locale}" has no languageBanner message for: ${missing.join(", ")}`,
        );
      }
      const text = Object.fromEntries(
        KEYS.map((key) => [key, t(key)]),
      ) as unknown as LanguageBannerText;
      return [locale, text] as const;
    }),
  );

  return (
    <LanguageSwitchBanner
      texts={Object.fromEntries(entries) as Record<Locale, LanguageBannerText>}
    />
  );
}
