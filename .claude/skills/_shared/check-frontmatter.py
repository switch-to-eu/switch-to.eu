# /// script
# requires-python = ">=3.9"
# dependencies = ["pyyaml"]
# ///
"""Check content files: YAML parses, and each key is in the right file.

Run with uv, which gets PyYAML by itself:

    uv run .claude/skills/_shared/check-frontmatter.py <file>...

Pass `.md` files (YAML frontmatter) and `data.yml` files. Plain `python3`
also works when PyYAML is installed. Prints `ok N files`, or one line per
problem and exits with status 1.

For an item in content/{services,guides,categories,landing-pages,pages}/<slug>/
it also checks the split between facts and words (see content-files.md):
- `data.yml` holds no word fields, its prices are structured, and its
  countries are codes.
- `<locale>.md` holds only word fields.
- `pricingTiers` in a locale file has one entry per tier in data.yml, and
  only words (name, priceNote, billingNote, features).
"""
import os
import re
import sys

import yaml

FRONTMATTER = re.compile(r"---\n(.*?)^---\n", re.S | re.M)

SEO = ["metaTitle", "metaDescription", "keywords", "ogTitle", "ogDescription"]
# Keep in step with "Facts and words" in content-files.md and
# scripts/content-to-data-yml.mjs.
WORDS = {
    "services": {
        "description", "features", "specs", "angle", "issues", "oneLineProblem",
        "whatYoudGain", "whatYoudLose", "faqs", "gdprNotes", "userSentiment",
        "recentNews", "pricingTiers", "startingPriceNote", *SEO,
    },
    "guides": {"title", "description", "missingFeatures", *SEO},
    "categories": {"title", "shortTitle", "description", "headline", "picks", "compare", *SEO},
    "landing-pages": {"title", "description", "headline", *SEO},
    "pages": {"title", "description", "headline", *SEO},
}
# Allowed in a translation file only (not en.md).
LOCALE_ONLY = {"services": {"name"}}
TIER_WORDS = {"name", "priceNote", "billingNote", "features"}
CURRENCIES = {"EUR", "USD", "CHF", "GBP"}
PERIODS = {"month", "year", "once"}
UNITS = {"user", "seat"}
MODELS = {"custom", "per-seat", "per-deployment", "per-message"}


def load(path):
    """Return (data, problem)."""
    try:
        with open(path, encoding="utf-8") as f:
            text = f.read()
    except OSError as e:
        return None, f"{path}: {e.strerror}"
    if path.endswith(".yml"):
        source = text
    else:
        m = FRONTMATTER.match(text)
        if not m:
            return None, f"{path}: no frontmatter block"
        source = m.group(1)
    try:
        data = yaml.safe_load(source) or {}
    except yaml.YAMLError as e:
        return None, f"{path}: " + " ".join(str(e).split())
    if not isinstance(data, dict):
        return None, f"{path}: frontmatter is not a mapping"
    return data, None


def item_of(path):
    """(collection, item dir, file name) for a content item file, else None."""
    parts = os.path.normpath(os.path.abspath(path)).split(os.sep)
    if len(parts) < 4 or parts[-4] != "content" or parts[-3] not in WORDS:
        return None
    return parts[-3], os.sep.join(parts[:-1]), parts[-1]


def price_problems(where, price):
    out = []
    if not isinstance(price, dict):
        return [f"{where}: must be a mapping (amount, currency, period, ...), not {price!r}"]
    amount = price.get("amount")
    if amount is None:
        if price.get("model") not in MODELS:
            out.append(f"{where}: needs `amount` or `model` ({', '.join(sorted(MODELS))})")
    elif not isinstance(amount, (int, float)) or isinstance(amount, bool) or amount < 0:
        out.append(f"{where}: `amount` must be a number >= 0")
    elif amount > 0 and price.get("currency") not in CURRENCIES:
        out.append(f"{where}: `currency` must be one of {', '.join(sorted(CURRENCIES))}")
    if "period" in price and price["period"] not in PERIODS:
        out.append(f"{where}: `period` must be one of {', '.join(sorted(PERIODS))}")
    if "per" in price and price["per"] not in UNITS:
        out.append(f"{where}: `per` must be one of {', '.join(sorted(UNITS))}")
    if "model" in price and price["model"] not in MODELS:
        out.append(f"{where}: `model` must be one of {', '.join(sorted(MODELS))}")
    return out


def country_problem(where, code):
    if isinstance(code, str) and re.fullmatch(r"[A-Z]{2}", code):
        return []
    return [f"{where}: must be a two-letter country code such as DE (quote 'NO'), not {code!r}"]


def split_problems(path, data):
    found = item_of(path)
    if not found:
        return []
    collection, item_dir, name = found
    words = WORDS[collection]
    out = []
    if name == "data.yml":
        for key in sorted(set(data) & (words - {"pricingTiers"})):
            out.append(f"{path}: `{key}` is a word field, it belongs in en.md")
        tiers = data.get("pricingTiers") or []
        for i, tier in enumerate(tiers, 1):
            if not isinstance(tier, dict) or not tier.get("name"):
                out.append(f"{path}: pricingTiers[{i}] needs a `name`")
                continue
            extra = set(tier) - {"name", "amount", "currency", "period", "per", "from", "model"}
            for key in sorted(extra):
                out.append(
                    f"{path}: pricingTiers[{i}].{key} is not a price field "
                    "(name, amount, currency, period, per, from, model); words go in en.md"
                )
            out.extend(price_problems(f"{path}: pricingTiers[{i}]", tier))
        if "startingPrice" in data:
            out.extend(price_problems(f"{path}: startingPrice", data["startingPrice"]))
        if collection == "services":
            out.extend(country_problem(f"{path}: location", data.get("location")))
            hq = data.get("headquarters")
            if hq is not None:
                if isinstance(hq, dict) and set(hq) <= {"city", "country"}:
                    out.extend(country_problem(f"{path}: headquarters.country", hq.get("country")))
                else:
                    out.append(f"{path}: headquarters must be a mapping (city, country), not {hq!r}")
        return out
    if not re.fullmatch(r"[a-z]{2}\.md", name):
        return []
    allowed = words | ({"draft"} | LOCALE_ONLY.get(collection, set()) if name != "en.md" else set())
    for key in sorted(set(data) - allowed):
        out.append(f"{path}: `{key}` is a fact, it belongs in data.yml")
    tiers = data.get("pricingTiers")
    if tiers:
        facts, _ = load(os.path.join(item_dir, "data.yml"))
        fact_tiers = (facts or {}).get("pricingTiers") or []
        if len(tiers) != len(fact_tiers):
            out.append(f"{path}: {len(tiers)} pricingTiers, data.yml has {len(fact_tiers)}")
        for i, tier in enumerate(tiers, 1):
            extra = set(tier or {}) - TIER_WORDS
            for key in sorted(extra):
                out.append(f"{path}: pricingTiers[{i}].{key} is a fact, it belongs in data.yml")
    return out


def problems(path):
    data, problem = load(path)
    if problem:
        return [problem]
    return split_problems(path, data)


def main(paths):
    if not paths:
        print("usage: check-frontmatter.py <file>...", file=sys.stderr)
        return 2
    found = [p for path in paths for p in problems(path)]
    for p in found:
        print(p)
    if found:
        return 1
    print("ok", len(paths), "files")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
