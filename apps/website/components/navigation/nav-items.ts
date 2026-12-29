import { NEWS_INDEX_ENABLED } from "@/lib/news";
import { getAllCategories } from "@/lib/content/loader";
import { getAllToolsSorted, getToolUrl } from "@switch-to-eu/blocks/data/tools";
import { getLocale, getTranslations } from "next-intl/server";
import type { MainNavItem } from "@switch-to-eu/blocks/components/nav-types";

const i18nKeyMap: Record<string, string> = {
  "eu-scan": "euScan",
};

const getNavCategories = (locale: string) =>
  getAllCategories(locale).sort((a, b) => a.title.localeCompare(b.title));

export async function getNavItems(): Promise<MainNavItem[]> {
  const locale = await getLocale();
  const categoryDocs = getNavCategories(locale);
  const categories = categoryDocs.map((category) => ({
    title: category.title,
    href: `/services/${category.slug}`,
    description: category.description,
    icon: category.icon ?? undefined,
  }));

  const t = await getTranslations("navigation");
  const tTools = await getTranslations("tools.items");

  const allTools = getAllToolsSorted();
  const toolChildren = allTools.map((tool) => {
    const i18nKey = i18nKeyMap[tool.id] ?? tool.id;
    return {
      title: tTools(`${i18nKey}.title`),
      href: getToolUrl(tool, locale),
      description: tTools(`${i18nKey}.description`),
      icon: tool.icon,
      isExternal: true,
      disabled: tool.status !== "active",
    };
  });

  return [
    {
      title: t("services"),
      dropdown: "mega",
      children: [...categories],
    },
    ...(NEWS_INDEX_ENABLED ? [{ title: t("news"), href: `/news` }] : []),
    {
      title: t("tools"),
      href: `/tools`,
      dropdown: "mega",
      children: toolChildren,
    },
    {
      title: t("about"),
      dropdown: "simple",
      children: [
        { title: t("aboutUs"), href: `/about` },
        { title: t("contribute"), href: `/contribute` },
      ],
    },
    {
      title: t("github"),
      href: "https://github.com/switch-to-eu/switch-to.eu",
      isExternal: true,
      mobileOnly: true,
    },
  ];
}
