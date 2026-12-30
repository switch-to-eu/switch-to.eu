import { type Metadata } from "next";
import { Calendar } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { RpcProvider } from "@switch-to-eu/rpc/client";
import { Header } from "@switch-to-eu/blocks/components/header";
import { Footer } from "@switch-to-eu/blocks/components/footer";
import { CreateLink } from "@switch-to-eu/blocks/components/create-link";
import { BrandIndicator } from "@switch-to-eu/blocks/components/brand-indicator";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { routing, type Locale } from "@switch-to-eu/i18n/routing";
import { notFound } from "next/navigation";
import { Link } from "@switch-to-eu/i18n/navigation";
import { NavLanguageSelector } from "@switch-to-eu/blocks/components/nav-language-selector";
import { HtmlLang } from "@switch-to-eu/blocks/components/html-lang";
import { SkipLink } from "@switch-to-eu/blocks/components/skip-link";
import { NavMenu } from "@switch-to-eu/blocks/components/nav-menu";
import { MobileNav } from "@switch-to-eu/blocks/components/mobile-nav";
import type { MainNavItem } from "@switch-to-eu/blocks/components/nav-types";
import { Toaster } from "@switch-to-eu/ui/components/toaster";
import { Toaster as SonnerToaster } from "sonner";
import { HeaderFeedback } from "@switch-to-eu/blocks/components/header-feedback";
import { mainSiteUrl } from "@switch-to-eu/blocks/data/main-site";
import { generateLanguageAlternates } from "@switch-to-eu/i18n/utils";
import { env } from "../../src/env";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "layout.metadata" });

  const baseUrl = env.NEXT_PUBLIC_URL;

  return {
    metadataBase: new URL(baseUrl),
    title: t("title"),
    description: t("description"),
    openGraph: {
      type: "website",
      siteName: "switch-to.eu",
      title: t("title"),
      description: t("description"),
      locale,
    },
    twitter: { card: "summary_large_image" },
    icons: {
      icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    },
    alternates: generateLanguageAlternates("", locale as Locale),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: "layout.header" });
  const navT = await getTranslations({ locale, namespace: "layout.nav" });
  const footerT = await getTranslations({ locale, namespace: "layout.footer" });
  const toolsT = await getTranslations({ locale, namespace: "footerTools" });
  const chromeT = await getTranslations({ locale, namespace: "chrome" });

  const navItems: MainNavItem[] = [{ title: navT("about"), href: mainSiteUrl(locale, "/about") }];

  return (
    <NextIntlClientProvider>
      <RpcProvider>
        <div className="flex min-h-screen flex-col bg-background">
          <HtmlLang />
          <SkipLink />
          <Header
            logo={
              <Link href="/">
                <div className="flex items-start gap-2 transition-opacity hover:opacity-80">
                  <div className="flex items-center justify-center mt-1">
                    <Calendar className="h-4 w-4 text-tool-primary" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-lg font-black text-tool-primary tracking-wide uppercase sm:text-xl leading-none">
                      Plotty
                    </span>
                    <BrandIndicator locale={locale} variant="compact" className="-mt-0.5" asSpan />
                  </div>
                </div>
              </Link>
            }
            navigation={
              <>
                <NavMenu navItems={navItems} />
                <CreateLink>{t("createPoll")}</CreateLink>
                <NavLanguageSelector locale={locale as Locale} />
              </>
            }
            mobileNavigation={
              <MobileNav navItems={navItems} locale={locale as Locale}>
                <CreateLink className="w-full">{t("createPoll")}</CreateLink>
              </MobileNav>
            }
          />
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </main>
          <Toaster
            sonner={SonnerToaster}
            label={chromeT("notifications")}
            closeLabel={chromeT("close")}
          />
          <HeaderFeedback toolId="plotty" />
          <Footer
            currentToolId="plotty"
            feedbackToolId="plotty"
            toolsSectionTitle={toolsT("sectionTitle")}
            linksSectionTitle={toolsT("linksTitle")}
            links={[
              {
                label: footerT("about"),
                href: mainSiteUrl(locale, "/about"),
              },
              {
                label: footerT("privacy"),
                href: "/privacy",
              },
            ]}
            branding={
              <div className="flex flex-col gap-1">
                <span className="text-lg font-black tracking-wide uppercase text-white">
                  Plotty
                </span>
                <BrandIndicator locale={locale} />
              </div>
            }
          />
        </div>
      </RpcProvider>
    </NextIntlClientProvider>
  );
}
