#!/usr/bin/env node
/**
 * Move the language-neutral facts of each content item into data.yml.
 *
 *   node scripts/content-to-data-yml.mjs            # migrate content/
 *   node scripts/content-to-data-yml.mjs --check    # report only, write nothing
 *
 * For every item in services, guides, categories, landing-pages and pages:
 * - Every en.md frontmatter key that is not a localized word field moves to
 *   data.yml. The script moves each key's lines as text, so quoting, comments
 *   and layout stay as they were. Group comments (`# Listing`, ...) go with
 *   the keys of their group.
 * - `pricingTiers` splits: name + structured price go to data.yml, the words
 *   (billingNote, priceNote, features) stay in en.md.
 * - `startingPrice` (text) becomes a structured price in data.yml plus a
 *   localized `startingPriceNote`.
 * - Locale files (nl.md, pt.md, ...) keep their words. Their `pricingTiers`
 *   lose the price, and their `startingPrice` becomes `startingPriceNote`.
 *
 * It is safe to run again: an item that already has data.yml only gets its
 * locale files converted. Run it after a rebase that brings in old-style
 * locale files. Articles are not touched: each article file is a full
 * translation (see .claude/skills/_shared/content-files.md).
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(path.join(ROOT, "apps/website/package.json"));
const matter = require("gray-matter");
// gray-matter's own js-yaml, so no new dependency.
const yaml = createRequire(require.resolve("gray-matter"))("js-yaml");

const CHECK = process.argv.includes("--check");

const SEO = ["metaTitle", "metaDescription", "keywords", "ogTitle", "ogDescription"];
/** Keys that stay in the locale files (words). Everything else is a fact. */
const WORDS = {
  services: [
    "description", "features", "specs", "angle", "issues", "oneLineProblem",
    "whatYoudGain", "whatYoudLose", "faqs", "gdprNotes", "userSentiment",
    "recentNews", "pricingTiers", "startingPriceNote", ...SEO,
  ],
  guides: ["title", "description", "missingFeatures", ...SEO],
  categories: ["title", "shortTitle", "description", "headline", "picks", "compare", ...SEO],
  "landing-pages": ["title", "description", "headline", ...SEO],
  pages: ["title", "description", "headline", ...SEO],
};

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

const CURRENCY = { "€": "EUR", $: "USD", "£": "GBP" };
const MODELS = {
  "custom pricing": "custom",
  custom: "custom",
  "priced per seat": "per-seat",
  "priced per deployment": "per-deployment",
  "per message": "per-message",
};
const PRICE_RE =
  /^(From )?([€$£])(\d+(?:\.\d+)?)(?:\/(user|seat))?(\/month|\/year| one-time)?(?:\s+(.*))?$/i;

/** Parse an English price text. Returns { price, note } or null. */
function parsePrice(text) {
  const raw = String(text).trim();
  const lower = raw.toLowerCase();
  if (MODELS[lower]) return { price: { model: MODELS[lower] }, note: null };
  const free = raw.match(/^(?:Free|[€$£]0(?:\.00)?(?:\/month)?)(?:\s*\((.*)\))?$/i);
  if (free) return { price: { amount: 0 }, note: free[1] ?? null };
  const m = raw.match(PRICE_RE);
  if (!m) return null;
  const price = { amount: Number(m[3]), currency: CURRENCY[m[2]] };
  if (m[4]) price.per = m[4].toLowerCase();
  if (m[5]) price.period = m[5].trim().replace("/", "").replace("one-time", "once");
  if (m[1]) price.from = true;
  let note = m[6]?.trim() || null;
  if (note) note = note.replace(/^\((.*)\)$/, "$1").replace(/^for\s+/i, "");
  return { price, note };
}

/**
 * The note in a translated price text: the part in brackets at the end, or
 * the words after the first price token ("€1,99/maand voor 100GB" → "100GB").
 * Only used when the English price has a note.
 */
function localNote(text) {
  const raw = String(text).trim();
  const paren = raw.match(/\(([^)]*)\)\s*$/);
  if (paren) return paren[1].trim();
  // The price comes before or after its symbol: "€1,99/maand" or "1,99 €/mês".
  const amount = /^(?:[€$£]\s?)?\d[\d.,]*(?:\s?[€$£])?(?:\/[^\s/]+)*/;
  const rest = amount.test(raw) ? raw.replace(amount, "").trim() : raw.split(/\s+/).slice(1).join(" ");
  return rest.replace(/^(voor|for|para|por|pour)\s+/i, "").trim() || null;
}

// ---------------------------------------------------------------------------
// Frontmatter as text blocks
// ---------------------------------------------------------------------------

/** Split a file into frontmatter lines and the rest (closing `---` and body). */
function splitFile(text) {
  const m = text.match(/^---\n([\s\S]*?)^---\n?/m);
  if (!m || m.index !== 0) throw new Error("no frontmatter");
  return { front: m[1].replace(/\n$/, "").split("\n"), rest: text.slice(m[0].length) };
}

/** Top-level blocks: { comment } or { key, lines }. */
function blocks(lines) {
  const out = [];
  for (const line of lines) {
    if (/^#/.test(line)) out.push({ comment: line });
    else if (/^[A-Za-z_][\w.-]*\s*:/.test(line)) out.push({ key: line.split(":")[0].trim(), lines: [line] });
    else if (out.length && out.at(-1).lines) out.at(-1).lines.push(line);
    else if (line.trim()) throw new Error(`unexpected line: ${line}`);
  }
  return out;
}

/** One YAML block for a key, in the house style (lists not indented). */
function dumpKey(key, value) {
  return yaml
    .dump({ [key]: value }, { lineWidth: -1, noArrayIndent: true })
    .replace(/\n$/, "")
    .split("\n");
}

/** Lay out blocks with their group comments. */
function render(items) {
  const lines = [];
  let lastComment = null;
  for (const item of items) {
    if (item.group && item.group !== lastComment) {
      lines.push(item.group);
      lastComment = item.group;
    }
    lines.push(...item.lines);
  }
  return lines;
}

// ---------------------------------------------------------------------------
// Migration
// ---------------------------------------------------------------------------

const report = { moved: 0, locales: 0, notes: [], problems: [] };

/** en.md → data.yml + en.md. Returns the structured tiers (or null). */
function migrateEn(collection, dir) {
  const enFile = path.join(dir, "en.md");
  const dataFile = path.join(dir, "data.yml");
  const words = new Set(WORDS[collection]);
  const text = fs.readFileSync(enFile, "utf8");
  const { front, rest } = splitFile(text);
  const parsed = matter(text).data;

  const facts = [];
  const kept = [];
  let group = null;
  for (const block of blocks(front)) {
    if (block.comment) {
      group = block.comment;
      continue;
    }
    if (block.key === "pricingTiers" && collection === "services") {
      const factTiers = [];
      const textTiers = [];
      for (const tier of parsed.pricingTiers ?? []) {
        if (!("price" in tier)) {
          report.problems.push(`${dir}: pricingTiers already split, left as is`);
          return null;
        }
        const p = parsePrice(tier.price);
        if (!p) {
          report.problems.push(`${dir}: cannot parse tier price "${tier.price}"`);
          return null;
        }
        factTiers.push({ name: tier.name, ...p.price });
        const words = {};
        if (p.note) words.priceNote = p.note;
        if (tier.billingNote) words.billingNote = tier.billingNote;
        if (tier.features?.length) words.features = tier.features;
        textTiers.push(words);
        if (p.note) report.notes.push(`${dir} tier "${tier.name}": "${tier.price}" → note "${p.note}"`);
      }
      facts.push({ group, lines: dumpKey("pricingTiers", factTiers) });
      kept.push({ group, lines: dumpKey("pricingTiers", textTiers) });
      continue;
    }
    if (block.key === "startingPrice" && collection === "services") {
      const p = parsePrice(parsed.startingPrice);
      if (!p) {
        report.problems.push(`${dir}: cannot parse startingPrice "${parsed.startingPrice}"`);
        return null;
      }
      facts.push({ group, lines: dumpKey("startingPrice", p.price) });
      if (p.note) {
        kept.push({ group, lines: dumpKey("startingPriceNote", p.note) });
        report.notes.push(`${dir} startingPrice: "${parsed.startingPrice}" → note "${p.note}"`);
      }
      continue;
    }
    (words.has(block.key) ? kept : facts).push({ group, lines: block.lines });
  }

  if (!CHECK) {
    fs.writeFileSync(dataFile, render(facts).join("\n") + "\n");
    fs.writeFileSync(enFile, `---\n${render(kept).join("\n")}\n---\n${rest}`);
  }
  report.moved++;
  return true;
}

/** nl.md / pt.md: tier words only, startingPrice → startingPriceNote. */
function migrateLocale(collection, dir, file, enTiers, enStartNote) {
  if (collection !== "services") return;
  const text = fs.readFileSync(file, "utf8");
  const parsed = matter(text).data;
  const legacyTiers = Array.isArray(parsed.pricingTiers) && parsed.pricingTiers.some((t) => "price" in t);
  const legacyStart = "startingPrice" in parsed;
  if (!legacyTiers && !legacyStart) return;

  const { front, rest } = splitFile(text);
  const out = [];
  for (const block of blocks(front)) {
    if (block.comment) {
      out.push(block.comment);
    } else if (block.key === "pricingTiers" && legacyTiers) {
      if (enTiers.length !== parsed.pricingTiers.length) {
        report.problems.push(`${file}: ${parsed.pricingTiers.length} tiers, data.yml has ${enTiers.length}`);
      }
      const tiers = parsed.pricingTiers.map((tier, i) => {
        const fact = enTiers[i] ?? {};
        const words = {};
        if (tier.name && tier.name !== fact.name) words.name = tier.name;
        if (fact.priceNote) {
          const note = localNote(tier.price);
          if (note) words.priceNote = note;
          report.notes.push(`${file} tier ${i + 1}: "${tier.price}" → note "${note ?? ""}"`);
        }
        if (tier.billingNote) words.billingNote = tier.billingNote;
        if (tier.features?.length) words.features = tier.features;
        return words;
      });
      out.push(...dumpKey("pricingTiers", tiers));
    } else if (block.key === "startingPrice" && legacyStart) {
      if (enStartNote) {
        const note = localNote(parsed.startingPrice);
        if (note) out.push(...dumpKey("startingPriceNote", note));
        report.notes.push(`${file} startingPrice: "${parsed.startingPrice}" → note "${note ?? ""}"`);
      }
    } else {
      out.push(...block.lines);
    }
  }
  if (!CHECK) fs.writeFileSync(file, `---\n${out.join("\n")}\n---\n${rest}`);
  report.locales++;
}

for (const collection of Object.keys(WORDS)) {
  const base = path.join(ROOT, "content", collection);
  if (!fs.existsSync(base)) continue;
  for (const slug of fs.readdirSync(base).sort()) {
    const dir = path.join(base, slug);
    if (!fs.statSync(dir).isDirectory() || !fs.existsSync(path.join(dir, "en.md"))) continue;
    const rel = path.relative(ROOT, dir);
    try {
      if (!fs.existsSync(path.join(dir, "data.yml"))) {
        if (!migrateEn(collection, dir)) continue;
      }
      // In a check run nothing moved yet, so the locale files can't be compared.
      if (!fs.existsSync(path.join(dir, "data.yml"))) continue;
      // Read the facts and English words as they are now (after the move).
      const factsNow = matter(`---\n${fs.readFileSync(path.join(dir, "data.yml"), "utf8")}\n---\n`).data;
      const enNow = matter(fs.readFileSync(path.join(dir, "en.md"), "utf8")).data;
      const enTiers = (factsNow?.pricingTiers ?? []).map((t, i) => ({ ...t, ...(enNow.pricingTiers?.[i] ?? {}) }));
      for (const file of fs.readdirSync(dir)) {
        if (!/^[a-z]{2}\.md$/.test(file) || file === "en.md") continue;
        migrateLocale(collection, dir, path.join(dir, file), enTiers, enNow.startingPriceNote);
      }
    } catch (error) {
      report.problems.push(`${rel}: ${error.message}`);
    }
  }
}

const rel = (line) => line.replaceAll(`${ROOT}/`, "");
for (const n of report.notes) console.log(`note: ${rel(n)}`);
for (const p of report.problems) console.log(`PROBLEM: ${rel(p)}`);
console.log(`${CHECK ? "would move" : "moved"} ${report.moved} items, ${report.locales} locale files${CHECK ? " (check only)" : ""}`);
process.exit(report.problems.length ? 1 : 0);
