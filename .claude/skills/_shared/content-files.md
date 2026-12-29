# Shared Helper: Content Files

Reference doc for every skill that reads or writes site content. Not an invocable skill.

All site content lives as markdown files in `content/` at the repo root. Skills read and edit them with the normal file tools (Read, Edit, Write, Grep, Glob). There is no CMS and no API. Review happens in `git diff` and PR review.

## Layout

```
content/
  services/<slug>/data.yml     # facts: the same in every language (numbers, enums, slugs, URLs, prices, research, workflow)
  services/<slug>/en.md        # English words in YAML frontmatter, body = main markdown content
  services/<slug>/nl.md        # optional: Dutch words that differ from en + translated body
  services/<slug>/pt.md        # optional: same as nl.md, European Portuguese, `draft: true` until reviewed
  categories/<slug>/{data.yml,en.md,nl.md,pt.md}
  guides/<slug>/{data.yml,en.md,nl.md,pt.md}     # body uses section markers (see below)
  landing-pages/<slug>/{data.yml,en.md,nl.md,pt.md}
  pages/<slug>/{data.yml,en.md,nl.md,pt.md}
  articles/<slug>/{en,nl,pt,fr}.md  # news articles, no data.yml, see "Articles" below (different locale rules)
```

- **Facts go in `data.yml`, words go in `<locale>.md`.** A fact is anything a translator would copy unchanged: a number, a price, an enum, a slug, a URL, a date, a brand name, research data, a workflow field. A word is text a reader reads in their language. The full split per collection is in "Facts and words" below. English is one locale like the others: en.md holds only English words.
- The directory name is the slug. There is no `slug` key in any file.
- Relations are slugs: `category: email`, `recommendedAlternative: proton-mail`, guide `sourceService: gmail` / `targetService: proton-mail`, landing page `recommendedServices` / `relatedService`.
- Images: `screenshot: /images/services/<file>` points at `apps/website/public/images/services/<file>`.
- Body content is plain GitHub-flavoured markdown. Use `##` for sections. The page title comes from `name` / `title`, so don't add an H1 to service, category or guide bodies.

## Finding things

| Task | How |
|---|---|
| Service by name | `grep -il '^name: .*<name>' content/services/*/data.yml` (case-insensitive; also try the slug: `ls content/services \| grep -i <stem>`) |
| Guide by source/target | `grep -l '^sourceService: <slug>$' content/guides/*/data.yml \| xargs grep -l '^targetService: <slug>$'` |
| Services in a category | `grep -l '^category: <category-slug>$' content/services/*/data.yml` |
| Field value across items | `grep -H '^researchStatus:' content/services/*/data.yml` (facts) or `content/services/*/en.md` (words) |
| Items missing a field | `grep -L '^seoScore:' content/services/*/data.yml` |
| Items without a translation | `for d in content/services/*/; do [ -f "$d/nl.md" ] \|\| echo "$d"; done` |
| Body word count | `awk 'BEGIN{n=0} /^---$/{n++; next} n>=2' <file> \| wc -w` |
| Drafts (not articles) | `grep -l '^draft: true' content/*/*/data.yml` |
| Articles awaiting approval (any locale) | `grep -l '^draft: true' content/articles/*/{en,nl}.md 2>/dev/null` |
| Approved articles without Dutch | `for d in content/articles/*/; do grep -q '^draft: true' "$d/en.md" \|\| [ -f "$d/nl.md" ] \|\| echo "$d"; done` |
| Dutch approved, French missing | `for d in content/articles/*/; do [ -f "$d/nl.md" ] && ! grep -q '^draft: true' "$d/nl.md" && [ ! -f "$d/fr.md" ] && echo "$d"; done` |
| Articles on a story | `grep -l '^story: <story-slug>$' content/articles/*/en.md` |
| Articles mentioning a service | `grep -lE '^services:.*\b<slug>\b\|/services/(eu\|non-eu)/<slug>\b' content/articles/*/en.md` |
| Articles citing a URL | `grep -lF '<url>' content/articles/*/*.md` |

If a name search returns more than one match, pick the exact one or ask the user.

## Key groups and order

Both files are grouped with YAML comment lines. Keep the comments, keep the group order, keep the key order inside each group. When you add a key that isn't there yet, put it at its documented position and in the right file. If the group comment is missing, add it in the right place.

### Services

```text
data.yml (plain YAML, no --- lines)
# Listing
name, region (eu | non-eu | eu-friendly), category, featured, location (country code), url, affiliateUrl,
freeOption, startingPrice, screenshot, pricingTiers (facts), tags
# Non-EU page (only used when region is non-eu)
recommendedAlternative
# Research (filled by /research)
researchStatus, lastResearchedAt, gdprCompliance, privacyPolicyUrl, pricingDetails,
pricingUrl, headquarters (city, country code), parentCompany, foundedYear, employeeCount, dataStorageLocations,
certifications, openSource, sourceCodeUrl, sourceUrls, redditMentions, researchNotes
# Workflow
draft, contentPipelineStatus, updatedAt, seoScore, seoNotes, lastSeoReviewAt

en.md / nl.md frontmatter
# Listing
startingPriceNote, description, features, specs, pricingTiers (words), angle
# Non-EU page
issues, oneLineProblem, whatYoudGain, whatYoudLose, faqs
# SEO
metaTitle, metaDescription, keywords, ogTitle, ogDescription
# Research
gdprNotes, userSentiment, recentNews
```

### Guides

```text
data.yml: category, sourceService, targetService, difficulty (beginner | intermediate | advanced),
          timeRequired, date, author, featuredOnHomepage, # Workflow group
en.md:    title, description, missingFeatures, # SEO group
```

### Categories, pages, landing pages

```text
data.yml: icon (categories), category / recommendedServices / relatedService (landing pages), # Workflow group
en.md:    title, shortTitle (categories), description, headline, picks, compare (categories), # SEO group
```

Not every file has every group. Empty fields are omitted, not written as `null`, `''` or `[]`. If a value becomes empty, delete the key.

## Field shapes

Arrays that were "one text field per row" in the old CMS are plain lists of strings.

```yaml
features:                 # also: tags, issues, keywords, dataStorageLocations, certifications,
- End-to-end encrypted    #       whatYoudGain, whatYoudLose, missingFeatures, recommendedServices
- Free tier available
sourceUrls:
- url: https://proton.me/pricing
  label: Proton Pricing page
  checkedAt: '2026-11-03'   # optional: date we last read the page (see _shared/evidence.md)
faqs:
- question: Can I keep my Gmail address?
  answer: |-
    No. You get a new address. You can forward Gmail to it for as long as you like.
userSentiment:
  positive: 12
  negative: 4
  mixed: 3
  summary: 2-3 sentence consumer-facing summary.
  lastUpdated: '2026-11-02'
redditMentions:
- subreddit: r/privacy
  postUrl: https://www.reddit.com/r/privacy/comments/...
  postTitle: ...
  sentiment: positive        # positive | negative | mixed | neutral
  snippet: ...
  date: '2026-10-14'
recentNews:
- source: TechCrunch
  url: https://...
  title: ...
  date: '2026-09-30'
  summary: One-sentence consumer-facing summary.
researchNotes: |-
  ## Company

  Markdown narrative...
```

### Prices

A price is facts in data.yml. The site formats it for each locale ("€3.99/month", "€3,99/maand", "3,99 €/mês") and writes "Free" in the reader's language, so nobody types a price twice.

```yaml
# data.yml
startingPrice:             # the cheapest way in, shown on cards and the service page
  amount: 3.99
  currency: EUR
  period: month
pricingTiers:              # facts per tier, in display order
- name: Free               # tier name (often a brand name), not translated
  amount: 0                # 0 = free
- name: Mail Plus
  amount: 3.99
  currency: EUR            # EUR | USD | CHF | GBP
  period: month            # month | year | once (one-time)
- name: Workspace Standard
  amount: 12.99
  currency: EUR
  per: user                # optional: user | seat
  period: month
- name: Mail Service
  amount: 1.5
  currency: EUR
  period: month
  from: true               # optional: "From €1.50/month"
- name: Enterprise
  model: custom            # no list price: custom | per-seat | per-deployment | per-message
```

```yaml
# en.md (and nl.md, ...): the words, one entry per tier in the same order
startingPriceNote: up to 5 GB   # optional, shown in brackets after the starting price
pricingTiers:
- features:
  - 1 GB storage
- priceNote: lifetime            # optional, shown in brackets after the price
  billingNote: billed annually   # optional
  features:
  - 15 GB storage
- name: Gratis                   # only in a translation, only when the tier name changes
  features: [...]
```

- The words list has exactly as many entries as the data.yml list. An entry with no words is `- {}`. The checker below reports a mismatch.
- Never write a price, a currency sign or "Free" in `priceNote`, `billingNote` or `startingPriceNote` when a field above can say it. Notes are for what the fields can't say ("plus usage", "excl. VAT", "self-hosted").
- `freeOption: true` (data.yml) says a free plan exists. Keep it in step with a tier or startingPrice of `amount: 0`.
- `specs` values and `pricingDetails` are still free text. A price there is written per locale for now.

### Buyer's-guide categories

A category with `picks` or `compare` renders as a buyer's guide (brief: `docs/design/2026-11-03-category-buyers-guide.md`): a green header with the `headline` (h1, falls back to `title`) and the first pick as a quick "Try <service>" click-through, then our picks, a comparison table, "How to choose" (the body), switching guides, all services. Without them the page keeps the plain layout. The editorial parts live in the category. Every fact lives in the listings, so a price fix updates the category page too.

```yaml
# content/categories/storage/en.md (picks and compare are words; nl.md repeats them whole)
picks:                      # 2 or 3, one per need
- label: Best overall
  service: proton-drive     # service slug in this category
  reason: One or two specific sentences, with a number or feature.
  tradeoff: One sentence, the main downside (the page adds "Worth knowing:").
compare:                    # category-specific table columns
- key: freeStorage          # key into each listing's specs
  label: Free storage
```

```yaml
# content/services/proton-drive/en.md
specs:                      # one short value (under 40 characters) per compare key
  freeStorage: 5 GB
  e2eEncryption: All files
```

- The table also shows head office (`headquarters`, else `location`) and `openSource` for every category.
- A `specs` key with no sourced value is left out. The page shows "Not listed", never "No" (evidence rule 1). Every value traces to a `sourceUrls` entry with `checkedAt`. The `checkedAt` dates are for our records, not for a "checked on" line on the page.
- The body has no `##` heading (the page adds "How to choose"). Use `###` per question.
- An affiliate link never decides a pick.

Enum values:
- `region` (decided 2026-11-03), by where the company has its head office:
  - `eu`: an EU member state.
  - `eu-friendly`: a service we recommend whose head office is outside the EU. That covers Switzerland, the UK, Norway and the rest of the EEA, and non-European organisations we still recommend (Signal, Brave, Bluesky).
  - `non-eu`: a service people switch away from.
  Both `eu` and `eu-friendly` show as alternatives and use `/services/eu/` URLs, so changing between them moves no page. An owner abroad doesn't change the label, but the page says so (for example Startpage, owned through System1).
- `recommendedAlternative` (decided 2026-11-03): pick an `eu` service where a good one exists, and fall back to `eu-friendly` only when no `eu` service fits the reader as well. Say why in the page when the pick is `eu-friendly`.
- `researchStatus`: `not-started | in-progress | needs-update | complete`
- `gdprCompliance`: `compliant | partial | non-compliant | unknown`. `compliant` shows as "Says it follows GDPR": the company states it and nothing we read contradicts it. It is not an audit result.
- `contentPipelineStatus`: `not-started | in-progress | written | humanized | seo-checked | translated | complete`

## Editing frontmatter safely

- **Use Edit, not a YAML round-trip.** Never load the frontmatter with a YAML library and dump it back. That drops the group comments, reorders keys, rewraps long strings and changes quoting. Make targeted Edit calls on the exact lines you change.
- **Quote when needed.** Wrap a string in single quotes when it contains `: ` or ` #`, starts with one of `' " - [ { * & ! | > % @ ?` or a backtick, or would otherwise parse as a number, boolean, null or date (`yes`, `no`, `true`, `1.0`, `2014`). Inside single quotes, write a literal `'` as `''`. Example: `metaTitle: 'Proton Mail: Swiss Encrypted Email'`.
- **Always quote dates**: `lastResearchedAt: '2026-11-02'`. Unquoted dates become Date objects in some parsers.
- **Long markdown values** (`researchNotes`, FAQ answers) use a `|-` block scalar indented two spaces. Every line of the block, blank lines included, belongs to the block until the indentation drops.
- **Lists** use the existing style: `- item` at the same indentation as the parent key.
- **One line per scalar.** Don't wrap long strings across lines.
- **Don't touch keys you weren't asked to change.**
- **Bump `updatedAt`** in data.yml to today (`'YYYY-MM-DD'`) whenever you change any file of an item.
- **data.yml has no `---` lines.** It is a plain YAML file with the same group comments and rules as frontmatter.

Validate after every write. Pass every file you changed. This must print `ok`:

```bash
uv run .claude/skills/_shared/check-frontmatter.py content/services/<slug>/data.yml content/services/<slug>/en.md
```

It also checks the split: a fact in a locale file, a word in data.yml, a text price, or a `pricingTiers` list whose length differs from data.yml is an error.

`uv` gets PyYAML by itself. Without `uv`, run the script with a `python3` that has PyYAML installed.

## Facts and words

Everything here applies to `pt.md` too, with one exception: `pt.md` may carry `draft: true` (last key) while the owner hasn't reviewed the Portuguese. In production a draft translation file is skipped and the page falls back to English. Style: `_shared/pt-pt.md`.

Only these fields are words. They may appear in `en.md` and in a translation file (`nl.md`, ...). Every other field is a fact and lives only in `data.yml`.

| Type | Word fields |
|---|---|
| Services | description, features, specs, angle, issues, oneLineProblem, whatYoudGain, whatYoudLose, faqs, gdprNotes, userSentiment, recentNews, pricingTiers (words only, see "Prices"), startingPriceNote, metaTitle, metaDescription, keywords, ogTitle, ogDescription + body. A translation may also override `name`. |
| Guides | title, description, missingFeatures, SEO fields + body |
| Categories | title, shortTitle, description, headline, picks, compare, SEO fields + body |
| Pages, landing pages | title, description, headline, SEO fields + body |

The site builds each page from data.yml, then en.md on top, then the locale's file on top of that.

Rules for a translation file (`nl.md`, ...):
- It holds only the word fields whose translated value **differs** from English. A missing key falls back to `en.md`. If the value would be identical, leave the key out.
- Fallback is per top-level key. A word list (`specs`, `picks`, `compare`, `userSentiment`, `recentNews`, `faqs`, `features`) goes into the translation whole, with untranslated parts (such as a pick's `service` slug or a `compare` key) copied from `en.md`. `pricingTiers` is the exception: it holds only words, one entry per tier, and the prices come from data.yml.
- It has no group comments. Keep the keys in the same relative order as `en.md`.
- It always carries the full translated body. If there is no translated body, there is no translation file.
- Never put a fact in it. The checker reports one.

Countries are ISO 3166-1 alpha-2 codes, never names. The site shows the name in the page language. `location` is one country, `headquarters` is a city and a country. Write Norway as `'NO'` with quotes, because some YAML parsers read a bare `NO` as false.

```yaml
location: DE
headquarters:
  city: Berlin
  country: DE
```

City names stay as written in every locale. Guide `timeRequired` is still English text and shows in English on every locale until it gets a structured form.

## Guide body markers

Guide bodies are split into sections with HTML comments. Keep every marker exactly as written. Write markdown only between them.

```markdown
<!-- section:intro -->

...markdown...

<!-- end-section -->

<!-- section:beforeYouStart -->
...
<!-- end-section -->

<!-- section:steps -->

<!-- step-start -->
<!-- step-meta
title: Create your Proton account
video: https://.../proton1.mp4
videoOrientation: landscape
complete: false
-->

...step markdown...

<!-- step-end -->

<!-- end-section -->

<!-- section:troubleshooting -->
...
<!-- end-section -->

<!-- section:outro -->
...
<!-- end-section -->
```

- Section order: `intro`, `beforeYouStart`, `steps`, `troubleshooting`, `outro`.
- `step-meta` is YAML. `title` is required. `video` (URL), `videoOrientation` (`landscape | portrait`) and `complete` (boolean) are optional. Quote the title if it contains `: `.
- Don't invent `video` URLs. Leave the key out when there is no video.

## Drafts

`draft: true` in data.yml (first key of the `# Workflow` group) hides the item from production builds. It still shows in `pnpm dev`.

- **New items** created by a skill must be written with `draft: true`. A human removes it during PR review to publish.
- **Existing items** (no `draft` key): edit in place and don't add `draft: true`. That would unpublish a live page. The PR review is the gate.
- Never remove `draft: true` yourself.

## Articles

News articles live in `content/articles/<slug>/`. They have no data.yml. They differ from other collections in two ways: **every locale file is a full article** (title, description, SEO and body all translated, no fallback to English), and **every locale file has its own `draft` flag**, because each language is approved separately.

The slug is English, kebab-case, 3 to 7 words, describing the news (`dutch-finance-ministry-cloud-tender`), with no date in it.

### en.md

```markdown
---
title: Dutch finance ministry puts €120M cloud contract up for EU tender
description: One or two sentences, 140-160 characters. Used as the standfirst and meta description.
date: '2026-11-02'          # publication date, set when written, updated on approval
type: news                  # news | analysis
story: dutch-government-cloud-exit          # knowledge/stories/<slug>
entities: [dutch-government, microsoft]     # knowledge/entities slugs
services: [microsoft-365, nextcloud]        # content/services slugs mentioned or recommended
categories: [storage]                       # content/categories slugs
guides: []                                  # content/guides slugs worth linking
sources:
  - {title: 'Finance ministry tenders sovereign cloud', publisher: NOS, url: 'https://…', date: '2026-10-30'}
author: Simon Peters
image: /images/articles/<slug>.jpg          # header photo, see "Article photos" below
imageAlt: 'The Danish parliament building, Christiansborg, seen from above'
imageCredit: 'Photo: Kristoffer Trolle, CC BY 2.0, via Wikimedia Commons'
imageCreditUrl: 'https://commons.wikimedia.org/…'   # the photo's licence/source page
# SEO
metaTitle: …                # optional, falls back to title
keywords: [sovereign cloud, Dutch government]
# Workflow
draft: true
updatedAt: '2026-11-02'
---

Body in markdown. 300-600 words for `news`, up to 1,200 for `analysis`.
```

- **Only en.md** holds the shared keys: `date`, `type`, `story`, `entities`, `services`, `categories`, `guides`, `sources`, `author`, `image`, `imageCredit`, `imageCreditUrl`. `imageAlt` may be translated.
- **Article photos:** every article gets a real, openly licensed photo of the place, institution or thing the news is about (a parliament building, a court, a data centre). No AI-generated images, no logos, no stock people-at-laptops. Find one via the Openverse API (`https://api.openverse.org/v1/images/?q=<query>&license=cc0,by,pdm&aspect_ratio=wide&size=large`), prefer Wikimedia Commons, and record `creator`, `license`, `license_version` and `foreign_landing_url`. Download the 1920px Wikimedia thumbnail (`…/commons/thumb/<a>/<ab>/<file>/1920px-<file>`, send a User-Agent with a contact URL, and wait between requests: Commons rate-limits). Convert to a 1600px-wide JPEG around quality 78 and save it as `apps/website/public/images/articles/<slug>.jpg`. Credit line: `Photo: <creator>, CC BY <version>, via Wikimedia Commons` (or `public domain (CC0)`). The credit renders under the header photo and links to `imageCreditUrl`. If nothing fitting and openly licensed exists, leave the image keys out: the page falls back to a text header.
- **Translations** (`nl.md`, `fr.md`) hold `title`, `description`, SEO keys, `draft` and the body, all translated. A missing locale file means the article doesn't exist in that language.
- **Body:** no H1 (the page renders `title`). Use `##` subheads only when the piece is longer than ~400 words. Link sources inline at the claim with a normal markdown link to the original URL. Link our own pages with root-relative paths without a locale (`/services/eu/nextcloud`, `/guides/storage/google-drive-to-pcloud`); the site adds the locale.
- **Every factual sentence** must be traceable to a claim in a `knowledge/sources` note whose `url` matches a link or a `sources` entry. `/news-check` enforces this.
- End `news` pieces with what an EU reader can do, linking the relevant services or guides. Use a heading that names the reader's situation. `## What this means for you` is a fallback. Skip it only when nothing actionable exists.

### Approval flow (per locale)

1. `/news-write` creates `en.md` with `draft: true`. A human reads it and removes `draft` to approve.
2. `/translate article <slug> nl` writes `nl.md` with `draft: true`. A human re-reads the Dutch and removes `draft`.
3. `/translate article <slug> fr` writes `fr.md` **without** `draft` (AI-only, no human review) and only after `nl.md` is approved.

The site serves a locale only if its file exists and has no `draft: true`. `fr` isn't a site locale yet, so `fr.md` files are stored but not served until it is added.

## Review

Nothing publishes automatically. Every change is a file change that a human reviews in `git diff` or a PR before merging. Skills never commit or push unless the user asks.
