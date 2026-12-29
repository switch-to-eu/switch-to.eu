import type { Metadata, ResolvingMetadata } from "next";
import { getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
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

const QUESTION = { text: "text", options: "options", correctIndex: "correctIndex", "timerOverride?": "timerOverride" } as const;

/** Parameter name to its description. A "?" marks an optional parameter. */
const TOOLS = {
  create_quiz: {
    title: "title",
    questions: "questions",
    "description?": "description",
    "timerSeconds?": "timerSeconds",
    "expirationHours?": "expirationHours",
    "scoringEnabled?": "scoringEnabled",
    "leaderboardEnabled?": "leaderboardEnabled",
  },
  get_quiz: { adminUrl: "adminUrl" },
  upsert_questions: { adminUrl: "adminUrl", questions: "upsertQuestions" },
  add_question: { adminUrl: "adminUrl", ...QUESTION },
  update_question: { adminUrl: "adminUrl", index: "index", ...QUESTION },
  remove_question: { adminUrl: "adminUrl", index: "index" },
  delete_quiz: { adminUrl: "adminUrl" },
} as const;

type ToolName = keyof typeof TOOLS;
type ParamKey = { [T in ToolName]: (typeof TOOLS)[T][keyof (typeof TOOLS)[T]] }[ToolName];

const HEADING = "font-heading text-3xl uppercase text-tool-primary";

function CodeBlock({ children }: { children: object }) {
  return (
    <pre
      tabIndex={0}
      className="overflow-x-auto rounded-2xl border border-black/10 bg-card p-4 font-mono text-sm"
    >
      <code>{JSON.stringify(children, null, 2)}</code>
    </pre>
  );
}

export default async function McpPage() {
  const t = await getTranslations("McpPage");
  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:5018";
  const protocol = headersList.get("x-forwarded-proto") ?? "http";
  const mcpUrl = `${protocol}://${host}/api/mcp/mcp`;

  return (
    <main className="mx-auto max-w-3xl space-y-12 px-4 py-8 sm:py-12">
      <div>
        <h1 className="mb-4 font-heading text-4xl uppercase text-tool-primary text-balance sm:text-5xl">
          {t("title")}
        </h1>
        <p className="text-lg">{t("intro")}</p>
      </div>

      <div className="space-y-6 rounded-3xl bg-tool-surface p-6 text-tool-surface-foreground">
        {(["privacy", "hostLink"] as const).map((key) => (
          <section key={key}>
            <h2 className="mb-1 font-heading text-2xl uppercase">{t(`${key}.title`)}</h2>
            <p>{t(`${key}.description`)}</p>
          </section>
        ))}
      </div>

      <section className="space-y-8">
        <h2 className={HEADING}>{t("setup.title")}</h2>
        <div>
          <h3 className="font-sans text-lg font-extrabold">{t("setup.http.title")}</h3>
          <p className="mb-3">{t("setup.http.description")}</p>
          <CodeBlock>{{ mcpServers: { quiz: { url: mcpUrl } } }}</CodeBlock>
        </div>
        <div>
          <h3 className="font-sans text-lg font-extrabold">{t("setup.stdio.title")}</h3>
          <p className="mb-3">{t("setup.stdio.description")}</p>
          <CodeBlock>
            {{ mcpServers: { quiz: { command: "npx", args: ["mcp-remote", mcpUrl] } } }}
          </CodeBlock>
        </div>
      </section>

      <section>
        <h2 className={`${HEADING} mb-4`}>{t("tools.title")}</h2>
        <div className="divide-y divide-black/10 rounded-3xl border border-black/10 bg-card px-4 sm:px-6">
          {(Object.keys(TOOLS) as ToolName[]).map((tool) => (
            <section key={tool} className="py-6">
              <h3 className="font-mono text-lg font-extrabold wrap-anywhere">{tool}</h3>
              <p className="mb-4">{t(`tools.${tool}`)}</p>
              <dl className="space-y-3 text-sm">
                {(Object.entries(TOOLS[tool]) as Array<[string, ParamKey]>).map(([param, key]) => (
                  <div key={param}>
                    <dt>
                      <code className="font-mono font-semibold">{param.replace("?", "")}</code>{" "}
                      <span className="text-muted-foreground">
                        {t(param.endsWith("?") ? "optional" : "required")}
                      </span>
                    </dt>
                    <dd>{t(`params.${key}`)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </section>
    </main>
  );
}
