import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type {
  Article,
  ArticleLocale,
  ArticleSource,
  Category,
  Guide,
  GuideStep,
  LandingPage,
  Locale,
  Page,
  Service,
} from "./types";
import { countryName } from "@/lib/country";
import { slugify } from "@/lib/markdown";
import { env } from "@/src/env";
import { env as serverEnv } from "@/src/env.server";

/**
 * Markdown content loader.
 *
 * Layout of `content/<collection>/<slug>/`:
 * - `data.yml`: the facts that are the same in every language (numbers, enums,
 *   slugs, URLs, structured prices, research, workflow).
 * - `en.md`: the English words (YAML frontmatter) plus the main body.
 * - `nl.md`, `pt.md` (optional): the translated words; any key they leave out
 *   falls back to English.
 *
 * The locale file overrides en.md key by key, and the result lies over
 * data.yml. A list of objects that is in data.yml and in a locale file
 * (`pricingTiers`) merges item by item, so data.yml holds a tier's price and
 * the locale file holds its features. For guides the body is split into
 * `<!-- section:name -->` blocks and translated sections fall back to English
 * one by one.
 *
 * A translation file with `draft: true` is a translation under review: it is
 * used in `next dev` and skipped in production builds, where that locale falls
 * back to English. The `draft` key itself never overrides the one in data.yml.
 *
 * Everything is parsed once per process. In development the cache is skipped
 * so edits show up on refresh.
 */

export const LOCALES: Locale[] = ["en", "nl", "pt"];

type Raw = Record<string, unknown>;
interface RawDoc {
  slug: string;
  /** data.yml */
  facts: Raw;
  /** Frontmatter of each locale file. */
  data: Partial<Record<Locale, Raw>>;
  body: Partial<Record<Locale, string>>;
}

interface Store {
  categories: Map<string, Category>;
  services: Map<string, Service>;
  guides: Map<string, Guide>;
  landingPages: Map<string, LandingPage>;
  pages: Map<string, Page>;
}

const isDev = env.NODE_ENV === "development";

/** Drafts are visible in `next dev` and hidden from production builds. */
const includeDrafts = env.NODE_ENV !== "production" || serverEnv.SHOW_DRAFTS === "1";

/**
 * `/content` at the repo root. Next runs from `apps/website` in dev, build and
 * the standalone server, and `outputFileTracingIncludes` in next.config.ts
 * ships the files alongside the server bundle.
 */
const CONTENT_ROOT = path.join(process.cwd(), "..", "..", "content");

export function getContentRoot(): string {
  return CONTENT_ROOT;
}

// ---------------------------------------------------------------------------
// Reading files
// ---------------------------------------------------------------------------

/** gray-matter turns unquoted YAML dates into Date objects. Undo that. */
function normalize(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Raw).map(([k, v]) => [k, normalize(v)])
    );
  }
  return value;
}

/**
 * Parse a content file. A file with broken frontmatter is skipped with an
 * error in the log instead of taking the whole site down.
 * `pnpm knowledge:index --check` reports the same files as errors.
 */
function parseFile(file: string): matter.GrayMatterFile<string> | null {
  try {
    return matter(fs.readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`[content] skipping ${path.relative(CONTENT_ROOT, file)}: ${(error as Error).message.split("\n")[0]}`);
    return null;
  }
}

/** Parse a data.yml file. A missing file is an empty object. */
function readFacts(file: string): Raw {
  if (!fs.existsSync(file)) return {};
  try {
    const text = fs.readFileSync(file, "utf8");
    const data = matter(`---\n${text}\n---\n`).data;
    return (normalize(data) ?? {}) as Raw;
  } catch (error) {
    console.error(`[content] skipping ${path.relative(CONTENT_ROOT, file)}: ${(error as Error).message.split("\n")[0]}`);
    return {};
  }
}

const isRecord = (value: unknown): value is Raw =>
  !!value && typeof value === "object" && !Array.isArray(value);

/**
 * Lay the words (`over`) on top of the facts (`base`). A list of objects that
 * both have, such as `pricingTiers`, merges item by item: data.yml holds each
 * tier's price, the locale file its features. Anything else in `over`
 * replaces the value in `base`.
 */
function merge(base: Raw, over: Raw): Raw {
  const out: Raw = { ...base };
  for (const [key, value] of Object.entries(over)) {
    const current = out[key];
    if (
      Array.isArray(current) && Array.isArray(value) &&
      current.length > 0 && current.every(isRecord) && value.every(isRecord)
    ) {
      out[key] = current.map((item, i) => ({ ...item, ...(value[i] ?? {}) }));
    } else {
      out[key] = value;
    }
  }
  return out;
}

function readCollection(collection: string): RawDoc[] {
  const dir = path.join(CONTENT_ROOT, collection);
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => {
      const doc: RawDoc = {
        slug: entry.name,
        facts: readFacts(path.join(dir, entry.name, "data.yml")),
        data: {},
        body: {},
      };
      for (const locale of LOCALES) {
        const file = path.join(dir, entry.name, `${locale}.md`);
        if (!fs.existsSync(file)) continue;
        const parsed = parseFile(file);
        if (!parsed) continue;
        const data = normalize(parsed.data) as Raw;
        if (locale !== "en") {
          if (!includeDrafts && data.draft === true) continue;
          delete data.draft;
        }
        doc.data[locale] = data;
        doc.body[locale] = parsed.content.trim();
      }
      return doc;
    })
    .filter((doc) => {
      if (!doc.data.en) {
        console.warn(`[content] ${collection}/${doc.slug} has no en.md, skipping`);
        return false;
      }
      return includeDrafts || (doc.facts.draft ?? doc.data.en.draft) !== true;
    });
}

/** Coerce a frontmatter scalar to string (YAML may parse numbers/booleans). */
function str(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

/**
 * The words (en.md, with the locale's file on top, key by key) laid over the
 * facts from data.yml.
 */
function localized(doc: RawDoc, locale: Locale): Raw {
  const en = doc.data.en ?? {};
  const words = locale === "en" ? en : { ...en, ...(doc.data[locale] ?? {}) };
  return merge(doc.facts, words);
}

/**
 * data.yml holds country codes. Pages get the country's name in their language:
 * `location: CH` and `headquarters: { city: Geneva, country: CH }` become
 * "Suíça" and "Geneva, Suíça" in Portuguese.
 */
function places(data: Raw, locale: Locale, owner: string) {
  const hq = data.headquarters as { city?: string; country?: string } | undefined;
  try {
    return {
      location: countryName(data.location, locale),
      headquarters: hq
        ? [hq.city, countryName(hq.country, locale)].filter(Boolean).join(", ")
        : null,
    };
  } catch (error) {
    throw new Error(`[content] ${owner}: ${(error as Error).message}`, {
      cause: error,
    });
  }
}

function localizedBody(doc: RawDoc, locale: Locale): string {
  return (doc.body[locale] || doc.body.en || "").trim();
}

function base(doc: RawDoc, data: Raw) {
  return {
    ...data,
    id: doc.slug,
    slug: doc.slug,
    updatedAt: (data.updatedAt as string | undefined) ?? "",
    locales: LOCALES.filter((l) => doc.data[l]),
  };
}

// ---------------------------------------------------------------------------
// Guide body sections
// ---------------------------------------------------------------------------

const SECTION_RE = /<!--\s*section:(\w+)\s*-->([\s\S]*?)<!--\s*end-section\s*-->/g;
const STEP_RE =
  /<!--\s*step-start\s*-->\s*<!--\s*step-meta\s*([\s\S]*?)-->([\s\S]*?)<!--\s*step-end\s*-->/g;

function parseSections(body: string): Record<string, string> {
  const sections: Record<string, string> = {};
  for (const match of body.matchAll(SECTION_RE)) {
    sections[match[1]!] = match[2]!.trim();
  }
  return sections;
}

function parseSteps(stepsSection: string | undefined): GuideStep[] {
  if (!stepsSection) return [];
  const used = new Set<string>();
  return [...stepsSection.matchAll(STEP_RE)].map((match, index) => {
    const meta = (normalize(matter(`---\n${match[1]!.trim()}\n---\n`).data) ?? {}) as Raw;
    const title = str(meta.title, `Step ${index + 1}`);
    let id = slugify(title) || `step-${index + 1}`;
    while (used.has(id)) id = `${id}-${index + 1}`;
    used.add(id);
    return {
      id,
      title,
      content: match[2]!.trim(),
      video: (meta.video as string | undefined) ?? null,
      videoOrientation: (meta.videoOrientation as GuideStep["videoOrientation"]) ?? null,
      complete: meta.complete === true,
    };
  });
}

// ---------------------------------------------------------------------------
// Building the store
// ---------------------------------------------------------------------------

function buildStore(locale: Locale): Store {
  const categories = new Map<string, Category>();
  for (const doc of readCollection("categories")) {
    const data = localized(doc, locale);
    categories.set(doc.slug, {
      ...base(doc, data),
      title: str(data.title, doc.slug),
      shortTitle: str(data.shortTitle) || str(data.title, doc.slug),
      description: str(data.description),
      content: localizedBody(doc, locale) || null,
    } as Category);
  }

  const resolveCategory = (slug: unknown, owner: string): Category => {
    const category = typeof slug === "string" ? categories.get(slug) : undefined;
    if (!category) throw new Error(`[content] ${owner}: unknown category "${String(slug)}"`);
    return category;
  };

  const services = new Map<string, Service>();
  const serviceDocs = readCollection("services");
  for (const doc of serviceDocs) {
    const data = localized(doc, locale);
    services.set(doc.slug, {
      ...base(doc, data),
      ...places(data, locale, `services/${doc.slug}`),
      category: resolveCategory(data.category, `services/${doc.slug}`),
      recommendedAlternative: null,
      content: localizedBody(doc, locale) || null,
    } as Service);
  }
  // Second pass once every service exists.
  for (const doc of serviceDocs) {
    const alt = doc.facts.recommendedAlternative ?? doc.data.en?.recommendedAlternative;
    if (typeof alt === "string") {
      services.get(doc.slug)!.recommendedAlternative = services.get(alt) ?? null;
    }
  }

  const resolveService = (slug: unknown) =>
    typeof slug === "string" ? (services.get(slug) ?? null) : null;

  const guides = new Map<string, Guide>();
  for (const doc of readCollection("guides")) {
    const data = localized(doc, locale);
    const sections = {
      ...parseSections(doc.body.en ?? ""),
      ...(locale === "en" ? {} : parseSections(doc.body[locale] ?? "")),
    };
    guides.set(doc.slug, {
      ...base(doc, data),
      title: str(data.title, doc.slug),
      description: str(data.description),
      category: resolveCategory(data.category, `guides/${doc.slug}`),
      sourceService: resolveService(data.sourceService),
      targetService: resolveService(data.targetService),
      intro: sections.intro || null,
      beforeYouStart: sections.beforeYouStart || null,
      steps: parseSteps(sections.steps),
      troubleshooting: sections.troubleshooting || null,
      outro: sections.outro || null,
    } as Guide);
  }

  const landingPages = new Map<string, LandingPage>();
  for (const doc of readCollection("landing-pages")) {
    const data = localized(doc, locale);
    landingPages.set(doc.slug, {
      ...base(doc, data),
      category: typeof data.category === "string" ? (categories.get(data.category) ?? null) : null,
      recommendedServices: ((data.recommendedServices as string[] | undefined) ?? [])
        .map(resolveService)
        .filter((s): s is Service => s !== null),
      relatedService: resolveService(data.relatedService),
      content: localizedBody(doc, locale) || null,
    } as LandingPage);
  }

  const pages = new Map<string, Page>();
  for (const doc of readCollection("pages")) {
    const data = localized(doc, locale);
    pages.set(doc.slug, {
      ...base(doc, data),
      title: str(data.title, doc.slug),
      content: localizedBody(doc, locale) || null,
    } as Page);
  }

  return { categories, services, guides, landingPages, pages };
}

const cache = new Map<Locale, Store>();

function toLocale(locale: string): Locale {
  return (LOCALES as string[]).includes(locale) ? (locale as Locale) : "en";
}

export function getStore(locale: string): Store {
  const loc = toLocale(locale);
  if (isDev) return buildStore(loc);
  let store = cache.get(loc);
  if (!store) {
    store = buildStore(loc);
    cache.set(loc, store);
  }
  return store;
}

// ---------------------------------------------------------------------------
// Collection accessors
// ---------------------------------------------------------------------------

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const byTitle = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title);

/** Services sorted by name (A→Z). */
export const getAllServices = (locale: string) =>
  [...getStore(locale).services.values()].sort(byName);
/** Categories sorted by title (A→Z). */
export const getAllCategories = (locale: string) =>
  [...getStore(locale).categories.values()].sort(byTitle);
export const getAllGuides = (locale: string) =>
  [...getStore(locale).guides.values()].sort(byTitle);
export const getAllLandingPages = (locale: string) =>
  [...getStore(locale).landingPages.values()].sort(byTitle);
export const getAllPages = (locale: string) =>
  [...getStore(locale).pages.values()].sort(byTitle);

export const findService = (slug: string, locale: string) =>
  getStore(locale).services.get(slug) ?? null;
export const findCategory = (slug: string, locale: string) =>
  getStore(locale).categories.get(slug) ?? null;
export const findGuide = (slug: string, locale: string) =>
  getStore(locale).guides.get(slug) ?? null;
export const findLandingPage = (slug: string, locale: string) =>
  getStore(locale).landingPages.get(slug) ?? null;
export const findPage = (slug: string, locale: string) =>
  getStore(locale).pages.get(slug) ?? null;

// ---------------------------------------------------------------------------
// Articles
//
// Each locale file is a full translation with its own `draft` flag (see
// .claude/skills/_shared/content-files.md, "Articles"). Shared metadata
// (date, story, relations, sources) lives only in en.md.
// ---------------------------------------------------------------------------

export const ARTICLE_LOCALES: ArticleLocale[] = ["en", "nl", "pt", "fr"];

interface RawArticle {
  slug: string;
  files: Partial<Record<ArticleLocale, { data: Raw; body: string }>>;
}

function readArticles(): RawArticle[] {
  const dir = path.join(CONTENT_ROOT, "articles");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => {
      const article: RawArticle = { slug: entry.name, files: {} };
      for (const locale of ARTICLE_LOCALES) {
        const file = path.join(dir, entry.name, `${locale}.md`);
        if (!fs.existsSync(file)) continue;
        const parsed = parseFile(file);
        if (!parsed) continue;
        const data = normalize(parsed.data) as Raw;
        if (!includeDrafts && data.draft === true) continue;
        article.files[locale] = { data, body: parsed.content.trim() };
      }
      return article;
    })
    .filter((article) => article.files.en);
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function buildArticles(locale: ArticleLocale): Article[] {
  const store = getStore(locale === "fr" ? "en" : locale);
  const lookup = <T>(map: Map<string, T>, slugs: unknown) =>
    stringList(slugs)
      .map((slug) => map.get(slug))
      .filter((v): v is T => v !== undefined);

  return readArticles()
    .filter((a) => a.files[locale])
    .map((a) => {
      const en = a.files.en!.data;
      const own = a.files[locale]!;
      const sources = (Array.isArray(en.sources) ? (en.sources as Raw[]) : [])
        .map((src): ArticleSource => ({
          title: str(src.title),
          publisher: str(src.publisher),
          url: str(src.url),
          date: str(src.date) || null,
        }))
        .filter((src) => !!src.url);
      return {
        ...own.data,
        id: a.slug,
        slug: a.slug,
        locale,
        locales: ARTICLE_LOCALES.filter((l) => a.files[l]),
        draft: own.data.draft === true,
        sample: en.sample === true,
        image: str(en.image) || null,
        imageAlt: str(own.data.imageAlt) || str(en.imageAlt),
        imageCredit: str(en.imageCredit),
        imageCreditUrl: str(en.imageCreditUrl),
        title: str(own.data.title, a.slug),
        description: str(own.data.description),
        date: str(en.date),
        type: en.type === "analysis" ? "analysis" : "news",
        story: str(en.story) || null,
        entities: stringList(en.entities),
        services: lookup(store.services, en.services),
        categories: lookup(store.categories, en.categories),
        guides: lookup(store.guides, en.guides),
        sources,
        author: str(en.author, "Switch-to.eu"),
        keywords: stringList(own.data.keywords),
        content: own.body,
        updatedAt: str(own.data.updatedAt) || str(en.updatedAt) || str(en.date),
      } as Article;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

const articleCache = new Map<ArticleLocale, Article[]>();

/** Published articles in a locale, newest first. */
export function getAllArticles(locale: string): Article[] {
  const loc = (ARTICLE_LOCALES as string[]).includes(locale) ? (locale as ArticleLocale) : "en";
  if (isDev) return buildArticles(loc);
  let articles = articleCache.get(loc);
  if (!articles) {
    articles = buildArticles(loc);
    articleCache.set(loc, articles);
  }
  return articles;
}

export const findArticle = (slug: string, locale: string) =>
  getAllArticles(locale).find((a) => a.slug === slug) ?? null;
