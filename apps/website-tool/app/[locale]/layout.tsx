import type { Metadata } from "next";
import PlausibleProvider from "next-plausible";
import { Globe } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { notFound } from "next/navigation";

import { Header } from "@switch-to-eu/blocks/components/header";
import { Footer } from "@switch-to-eu/blocks/components/footer";
import { BrandIndicator } from "@switch-to-eu/blocks/components/brand-indicator";
import { routing, type Locale } from "@switch-to-eu/i18n/routing";
import { Link } from "@switch-to-eu/i18n/navigation";
import { NavLanguageSelector } from "@switch-to-eu/blocks/components/nav-language-selector";
import { HtmlLang } from "@switch-to-eu/blocks/components/html-lang";
import { SkipLink } from "@switch-to-eu/blocks/components/skip-link";
import { NavMenu } from "@switch-to-eu/blocks/components/nav-menu";
import { MobileNav } from "@switch-to-eu/blocks/components/mobile-nav";
import type { MainNavItem } from "@switch-to-eu/blocks/components/nav-types";
import { HeaderFeedback } from "@switch-to-eu/blocks/components/header-feedback";
import { getAllToolsSorted } from "@switch-to-eu/blocks/data/tools";
import { mainSiteUrl } from "@switch-to-eu/blocks/data/main-site";
import { RpcProvider } from "@switch-to-eu/rpc/client";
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
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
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
  setRequestLocale(locale);

  const navT = await getTranslations({ locale, namespace: "layout.nav" });
  const footerT = await getTranslations({
    locale,
    namespace: "layout.footer",
  });
  const toolsT = await getTranslations({ locale, namespace: "footerTools" });

  const allTools = getAllToolsSorted();
  const navItems: MainNavItem[] = [
    {
      title: navT("tools"),
      dropdown: "mega",
      children: allTools
        .filter((tool) => tool.id !== "eu-scan")
        .map((tool) => ({
          title: tool.name,
          href: tool.url,
          description: toolsT(tool.id as Parameters<typeof toolsT>[0]),
          icon: tool.icon,
          isExternal: true,
          disabled: tool.status !== "active",
        })),
    },
  ];

  return (
    <PlausibleProvider src="https://plausible.io/js/pa-sqalhzlYPOApv7CvaJ1VA.js">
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
                      <Globe className="h-4 w-4 text-tool-primary" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-lg font-black text-tool-primary tracking-wide uppercase sm:text-xl leading-none">
                        EU-Scan
                      </span>
                      <BrandIndicator
                        locale={locale}
                        variant="compact"
                        className="-mt-0.5"
                        asSpan
                      />
                    </div>
                  </div>
                </Link>
              }
              navigation={
                <>
                  <NavMenu navItems={navItems} />
                  <NavLanguageSelector locale={locale as Locale} />
                </>
              }
              mobileNavigation={<MobileNav navItems={navItems} locale={locale as Locale} />}
            />
            <div id="main" tabIndex={-1} className="flex-1 outline-none">
              {children}
            </div>
            <HeaderFeedback toolId="eu-scan" />
            <Footer
              currentToolId="eu-scan"
              feedbackToolId="eu-scan"
              toolsSectionTitle={toolsT("sectionTitle")}
              linksSectionTitle={toolsT("linksTitle")}
              links={[
                {
                  label: footerT("privacy"),
                  href: mainSiteUrl(locale, "/privacy"),
                  external: true,
                },
                {
                  label: footerT("terms"),
                  href: mainSiteUrl(locale, "/terms"),
                  external: true,
                },
              ]}
              branding={
                <div className="flex flex-col gap-1">
                  <span className="text-lg font-black tracking-wide uppercase text-white">
                    EU-Scan
                  </span>
                  <BrandIndicator locale={locale} />
                </div>
              }
            />
          </div>
        </RpcProvider>
      </NextIntlClientProvider>
    </PlausibleProvider>
  );
}
