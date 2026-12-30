"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@switch-to-eu/i18n/navigation";
import { mainSiteUrl } from "../data/main-site";

const linkClassName =
  "text-orange-400 hover:text-orange-300 transition-colors font-semibold underline";

interface FooterCopyrightProps {
  /** Set on the tool apps, where "/" is the home page of the tool. */
  linkToMainSite?: boolean;
}

export function FooterCopyright({ linkToMainSite = false }: FooterCopyrightProps) {
  const t = useTranslations("footer");
  const locale = useLocale();
  const currentYear = new Date().getFullYear();

  return (
    <p className="text-xs text-white/75">
      &copy;{" "}
      {t.rich("copyright", {
        year: String(currentYear),
        link: (chunks) =>
          linkToMainSite ? (
            <a href={mainSiteUrl(locale, "/")} className={linkClassName}>
              {chunks}
            </a>
          ) : (
            <Link href="/" className={linkClassName}>
              {chunks}
            </Link>
          ),
      })}{" "}
      <a
        href="https://www.vinnie.studio/"
        target="_blank"
        rel="noopener noreferrer"
        className={linkClassName}
      >
        Studio Vinnie
      </a>
      {" & "}
      <a
        href="https://www.mvpeters.com/"
        target="_blank"
        rel="noopener noreferrer"
        className={linkClassName}
      >
        MVPeters
      </a>
    </p>
  );
}
