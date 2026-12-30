import type { Metadata, ResolvingMetadata } from "next";
import { getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";
import { CodeBlock } from "@components/code-block";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";
import { Container } from "@switch-to-eu/blocks/components/container";
import { routing } from "@switch-to-eu/i18n/routing";
import { createPageMetadata } from "@switch-to-eu/i18n/seo";

export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "layout.pages.mcp" });
  return createPageMetadata(parent, "mcp", locale, {
    title: t("title"),
    description: t("description"),
  });
}

export default async function McpPage() {
  const t = await getTranslations("McpPage");
  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:5016";
  const protocol = headersList.get("x-forwarded-proto") ?? "http";
  const mcpUrl = `${protocol}://${host}/api/mcp/mcp`;

  const labels = {
    copyLabel: t("copy"),
    copiedLabel: t("copied"),
    failedLabel: t("copyFailed"),
  };
  const heading = "font-heading text-2xl uppercase text-tool-primary sm:text-3xl";

  return (
    <PageLayout paddingTopMobile paddingBottomMobile>
      <Container className="max-w-3xl space-y-12">
        <div>
          <h1 className="font-heading text-4xl uppercase text-tool-primary sm:text-5xl">
            {t("hero.title")}
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">
            {t("hero.subtitle")}
          </p>
          <p className="mt-3 text-muted-foreground">
            {t("whatIsMcp.description")}
          </p>
        </div>

        <section className="rounded-3xl border border-brand-yellow bg-brand-yellow/15 p-6 sm:p-8">
          <h2 className={heading}>{t("security.title")}</h2>
          <p className="mt-2 text-foreground">{t("security.description")}</p>
          <Button asChild className="mt-5">
            <Link href="/create">{t("security.cta")}</Link>
          </Button>
        </section>

        <section>
          <h2 className={heading}>{t("setup.title")}</h2>
          <div className="mt-4 space-y-8">
            <div className="space-y-3">
              <h3 className="text-lg font-semibold">{t("setup.serverUrl")}</h3>
              <CodeBlock name={t("setup.serverUrl")} {...labels}>
                {mcpUrl}
              </CodeBlock>
            </div>
            <div className="space-y-3">
              <h3 className="text-lg font-semibold">
                {t("setup.streamableHttp.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("setup.streamableHttp.description")}
              </p>
              <CodeBlock name={t("setup.streamableHttp.title")} {...labels}>
                {config({ url: mcpUrl })}
              </CodeBlock>
            </div>
            <div className="space-y-3">
              <h3 className="text-lg font-semibold">
                {t("setup.stdio.title")}
              </h3>
              <p className="text-muted-foreground">
                {t("setup.stdio.description")}
              </p>
              <CodeBlock name={t("setup.stdio.title")} {...labels}>
                {config({ command: "npx", args: ["mcp-remote", mcpUrl] })}
              </CodeBlock>
            </div>
          </div>
        </section>

        <section>
          <h2 className={heading}>{t("tools.title")}</h2>
          <div className="mt-4 rounded-3xl border border-black/10 bg-card p-6 sm:p-8">
            <h3 className="font-mono text-lg font-semibold">create_privnote</h3>
            <p className="mt-1 text-muted-foreground">
              {t("tools.createPrivnote.description")}
            </p>
            <dl className="mt-5 grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr] sm:gap-y-3">
              {(
                [
                  "content",
                  "expiry",
                  "burnAfterReading",
                  "password",
                  "language",
                ] as const
              ).map((param) => (
                <div key={param} className="contents">
                  <dt className="font-mono text-sm font-semibold max-sm:mt-3 sm:pt-0.5">
                    {param}
                  </dt>
                  <dd className="text-muted-foreground">
                    {t.rich(`tools.createPrivnote.params.${param}`, {
                      code: (chunks) => (
                        <code className="font-mono text-sm">{chunks}</code>
                      ),
                    })}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </Container>
    </PageLayout>
  );
}

function config(server: object): string {
  return JSON.stringify({ mcpServers: { privnote: server } }, null, 2);
}
