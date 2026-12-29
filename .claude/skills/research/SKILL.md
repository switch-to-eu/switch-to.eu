---
name: research
description: Research a digital service and store structured findings in its content files (content/services/<slug>/data.yml and en.md). Gathers company basics, pricing, privacy posture, Reddit sentiment, and recent news via Jina Reader/Search and the Reddit MCP. Use when asked to research a service, investigate a company, gather pricing/privacy/compliance data, or populate the research fields on a service. Also refreshes services flagged by news in knowledge/flags.md ("research flagged"). Trigger phrases include "research this service", "investigate", "gather data on", "fill in research for", "research flagged services".
argument-hint: "service name (e.g. 'ProtonMail'); comma-separate for multiple; 'flagged' (or no argument) for services flagged by news in knowledge/flags.md; add --dry-run to gather without writing"
---

# Service Research Skill

Research a digital service and store structured findings in the `# Research` group of `content/services/<slug>/data.yml` (facts) and `content/services/<slug>/en.md` (the words: `gdprNotes`, `userSentiment`, `recentNews`). Populates both the pre-existing research fields (GDPR, pricing, headquarters, certifications) AND the newer structured fields (`userSentiment`, `redditMentions`, `recentNews`) that render on the public service page.

Read these helpers first:
- `../_shared/jina.md` — Reader + Search
- `../_shared/reddit.md` — sentiment gathering
- `../_shared/content-files.md` — file layout, field shapes, frontmatter editing rules, validation
- `../_shared/evidence.md` — what counts as proof, where dates go, how to word absences and company claims
- `../_shared/voice.md` — tone rules for any consumer-facing copy we generate

## Inputs

- Argument: service name, or comma-separated list of service names.
- `flagged`, or no argument: the services listed in `knowledge/flags.md`, oldest flag first (see **Flagged services** below). With no argument and no flags, ask which service to research.
- Flags: `--dry-run` — gather and print the would-be data.yml and en.md changes, don't edit the files.

## Per-service flow

### Step 1: Resolve the service

Find the files: `grep -il '^name: .*<name>' content/services/*/data.yml`, or match the slug with `ls content/services | grep -i <stem>`. Read the whole `data.yml` and `en.md`.

If none found, ask the user whether to create a new service or correct the name. A new service gets a new `content/services/<slug>/` folder (lowercase, hyphenated slug): `data.yml` with at least `name`, `region`, `category` in `# Listing`, the research facts, and `draft: true` in `# Workflow`, plus `en.md` with the English research words (see `_shared/content-files.md`).

If found, check what the knowledge base already knows: `pnpm -s knowledge node services/<slug> 2>/dev/null`. If it says there is no store, run `pnpm knowledge:index` once. A store a few hours old is fine here. It shows open flags and news under Events, the check date of every source, and the owner under Links (the line ending `provides → this`). `pnpm -s knowledge node <company-id> 2>/dev/null` gives the owner's dated fact lines, if it has a knowledge page. A fact or flag newer than the research is a lead: confirm it on the vendor's pages in Step 2 before it goes in a field.

Then set `researchStatus: in-progress` and `lastResearchedAt: '<today>'` in `data.yml` so parallel runs don't collide.

### Step 2: Gather data in parallel

Dispatch these fetches concurrently; don't serialize.

**(a) Vendor site pages via Jina Reader** (see `_shared/jina.md`)
- `<url>` — homepage / about page
- `<url>/pricing` — pricing page
- `<url>/privacy` — privacy policy
- `<url>/security` — security page (404 is fine, just skip)

If Jina Reader returns empty / 403 / 429 for any URL, fall through to Playwright local as described in `_shared/jina.md`. Log which fetcher succeeded for each URL.

**(b) Reddit sentiment via Reddit MCP** (see `_shared/reddit.md`)
- For each default subreddit, search the service name with `time_filter=year`, `limit=25`.
- For the top 5 upvoted posts, optionally `get_post_comments(limit=5, sort="top")` to pull quotable snippets.

**(c) Recent news via Jina Search**
- Query: `"<service name>" review`, `"<service name>" news`, `"<service name>" privacy`
- `num=10`, `gl=nl`, `hl=en`, `X-Respond-With: markdown` header to get article body content in the same call.
- Post-filter to results dated within the last 12 months.

**(d) Security / breach scan via Jina Search**
- Query: `"<service name>" data breach`, `"<service name>" security audit` — `num=5` each.
- Extract any specific incident mentions with dates for `researchNotes`.

### Step 3: Process Reddit data into structured form

For each collected Reddit post / top comment:

- Classify sentiment per `_shared/reddit.md` heuristics: `positive | negative | mixed | neutral`.
- Extract a 150–250 char snippet from the most relevant sentence.
- Populate `redditMentions[]` with `{ subreddit, postUrl, postTitle, sentiment, snippet, date }`.

Aggregate counts into `userSentiment`:
- `positive`, `negative`, `mixed` = counts of each bucket.
- `summary` = 2–3 sentence consumer-facing description in EN (the `translate` skill handles NL later).
- `lastUpdated` = today.

If no Reddit data found, set `summary = "No recent Reddit discussion found in the last 12 months."` and all counts to 0. Don't fabricate.

### Step 4: Process news data into structured form

Dedup by URL. Keep the top 10 by recency. For each:
- `source` (publication name, parsed from URL or snippet)
- `url`, `title`, `date`
- `summary`: 1-sentence consumer-facing summary generated from the Jina-read body (EN only).

Populate `recentNews[]`. If empty, leave it as `[]`.

### Step 5: Populate existing research fields

Same mapping as the previous version of this skill. Key fields (all in `data.yml`, except `gdprNotes`, which is a word and goes in `en.md`):

| Finding | Field |
|---|---|
| GDPR posture | `gdprCompliance` (compliant / partial / non-compliant / unknown) |
| GDPR summary | `gdprNotes` (localized, EN here, in `en.md`) |
| Privacy policy URL | `privacyPolicyUrl` |
| Pricing narrative | `pricingDetails` |
| Pricing page URL | `pricingUrl` |
| HQ city+country | `headquarters` (`city`, and `country` as a two-letter code) |
| Parent company | `parentCompany` |
| Founded year | `foundedYear` |
| Employees | `employeeCount` |
| Data storage locations | `dataStorageLocations[]` |
| Certifications | `certifications[]` |
| Open source | `openSource`, `sourceCodeUrl` |
| All source URLs | `sourceUrls[]`, each page read in this run with `checkedAt: '<today>'` |

Also update `# Listing` fields in `data.yml` if empty or clearly outdated: `location` (two-letter country code, `DE`), `url`, `freeOption`, `startingPrice`, `pricingTiers`. Prices are structured (`amount`, `currency`, `period`, `per`, `from`, `model`; `amount: 0` = free), never text like "Free" or "€3.99/month". If you add, remove or reorder a data.yml tier, keep the `pricingTiers` words list in `en.md` (and any `nl.md`) at the same length and order. See "Prices" in `_shared/content-files.md`.

Apply `_shared/evidence.md` to every value:
- A feature that the pricing or feature page doesn't mention is "not listed", not missing. Record it as "not listed on the <page> (as of <Month YYYY>)" or leave it out.
- Prices in `pricingDetails` end with "(as of <Month YYYY>)". Record the billing period with each price.
- Practices only the company can see (logging, staff access, deletion) go in as the company's statement: "Privacy policy says ...".
- Reddit and reviews feed `userSentiment`, `redditMentions` and incidents. Never use them as the source for a price, a limit or a feature.

### Step 6: Generate the `researchNotes` markdown narrative

Write markdown synthesizing all gathered data, stored as a `|-` block scalar (see `_shared/content-files.md`). Section order (`##` headings):

1. **Company** — founded, HQ, parent, size, open-source status.
2. **Pricing** — free tier, paid tiers, enterprise. Each price "as of <Month YYYY>", with its billing period.
3. **Privacy & GDPR** — compliance posture, data locations, notable concerns.
4. **Security** — certifications, audits, known incidents with dates.
5. **User sentiment** — derived from `userSentiment.summary` + one concrete quote from `redditMentions[]`.
6. **Recent news** — up to 3 most recent items from `recentNews[]` as a bulleted list.
7. **Sources** — cite each URL used.

In each section, state what the sources say first. Put our reading after it, marked as ours ("In practice", "For most users"). Don't mix the two in one sentence.

### Step 7: Merge semantics — don't clobber good data

Before editing the file:

- **Scalar fields** (`headquarters`, `foundedYear`, `gdprCompliance`, etc.): write only if the new value is non-empty.
- **Pre-existing array fields** (`certifications`, `dataStorageLocations`): replace wholesale only if the new array is non-empty.
- **`sourceUrls`**: merge by URL. Set `checkedAt: '<today>'` on every URL read in this run, and add new URLs. Keep the other entries with their old `checkedAt`, unless the page is gone (then delete the entry).
- **New structured fields** (`userSentiment`, `redditMentions`, `recentNews`): always replace with fresh data — they're time-sensitive. If the fresh `redditMentions` / `recentNews` list is empty, delete the key rather than keeping stale entries.
- **`researchNotes`**: always regenerate.

### Step 8: Write to the content file

Edit `content/services/<slug>/data.yml` with the merged facts, including `researchStatus: complete`, `lastResearchedAt: '<today>'` and `updatedAt: '<today>'`, and `content/services/<slug>/en.md` with the words (`gdprNotes`, `userSentiment`, `recentNews` in its `# Research` group). Follow `_shared/content-files.md`: targeted Edit calls, keep the group comments and key order, quote where needed, `researchNotes` stays the last key of the data.yml `# Research` group. Run the validation snippet afterwards on both files.

Don't touch `nl.md` (except to keep a `pricingTiers` words list in step with data.yml). Most research fields are facts in data.yml. The localized ones (`gdprNotes`, `userSentiment`, `recentNews`) are written in English here, and `/translate` adds the Dutch versions later.

Skip if `--dry-run`; print the would-be data.yml and en.md changes as YAML blocks instead.

## Flagged services

`/news-ingest` appends a line to `knowledge/flags.md` when news changes something a listing states (format in `knowledge/README.md`):

```
- 2026-11-02 · services/proton-mail · price increase for Mail Plus · [[2026-11-02-proton-pricing#c1]]
```

In `flagged` mode:

1. Collect the flagged slugs: `rg -o "· services/([a-z0-9-]+) ·" -r '$1' knowledge/flags.md | awk '!seen[$0]++'` (keeps file order, oldest first). Skip and report any slug without `content/services/<slug>/data.yml`.
2. For each service, read the cited claim(s) first: `pnpm -s knowledge node <source-slug> 2>/dev/null` lists the source's claims and its file path. That's what changed. Check that specific point on the vendor's own pages in Step 2, and make sure the fields it affects (`startingPrice`, `pricingTiers`, `pricingDetails`, `parentCompany`, `dataStorageLocations`, `headquarters`, `recentNews`, `researchNotes`) end up correct. Add the news item to `recentNews`.
3. Run the normal per-service flow.
4. When the service file is updated and validated, delete that service's lines from `knowledge/flags.md` (all of them, if the research covered every flagged issue; otherwise only the ones it covered, and say which remain). Leave the header untouched.
5. If the research can't confirm the flagged change (the vendor page still says otherwise), keep the flag line and say why in the output.

Knowledge files changed, so close per `../_shared/knowledge.md`: `pnpm knowledge:index`, then one line per service in `knowledge/log.md`:

```
2026-11-03 research | services/proton-mail | flag cleared: price increase for Mail Plus
```

Several flagged services can run in parallel through `/bulk-research` with the list of slugs. The flags.md edit and log lines stay with the main agent, after the subagents finish.

## Error handling

| Failure | Behaviour |
|---|---|
| Vendor site unreachable | Note in `researchNotes`; preserve existing data for that field. |
| Jina Reader empty | Fall through to Playwright local; if that also fails, note gap in `researchNotes`. |
| All fetchers fail for a URL | Skip that URL; note gap in `researchNotes`. |
| Reddit empty | `redditMentions: []`, `userSentiment.summary = "No recent Reddit discussion found"`, counts 0. |
| Jina Search empty for news | `recentNews: []`, note in `researchNotes`. |
| File edit or validation fails | Fix the YAML; if you can't, revert that file with `git checkout -- <file>`, abort this service, continue batch. |

## Output format

Per service:
```
✓ research: <service name>
  Reddit: <N> mentions (<P>/<N>/<M> positive/negative/mixed)
  News: <N> items in last 12 months
  Updated: <list of fields written>
  → Updated content/services/<slug>/data.yml, en.md
```

Batch: `N researched • M errors`.

`--dry-run`: print the would-be data.yml and en.md changes instead of the summary.

## Cost per service

- Reddit MCP: ~4 searches (free)
- Jina Search: ~5 queries (with content) = ~50k tokens (~0.5% of monthly budget)
- Jina Reader: ~4 pages (negligible)
- File writes: 1

Per service: $0 out-of-pocket, 2–3 min. Backfilling 50 services at 5-parallel: ~1h wall-clock.

## Important notes

- EN-only for `userSentiment.summary` and `recentNews[].summary` in this phase. The existing `translate` skill picks them up on a later run.
- Cite sources: every non-obvious claim in `researchNotes` must reference a `sourceUrls[]` entry. Run the self-check in `_shared/evidence.md` before Step 8.
- Respect Reddit's Responsible Builder Policy (see `_shared/reddit.md`): always credit source URL when rendering a Reddit quote on the public site.
- Follow `_shared/voice.md` for any consumer-facing prose. Summaries should be direct, honest, specific — no marketing fluff, no em dashes, no banned words.
