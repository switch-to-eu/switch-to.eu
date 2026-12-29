import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DISMISS_KEY,
  LanguageSwitchBanner,
  type LanguageBannerText,
} from "@/components/layout/LanguageSwitchBanner";
import { locales, type Locale } from "@switch-to-eu/i18n/routing";
import en from "@switch-to-eu/i18n/messages/website/en.json";
import nl from "@switch-to-eu/i18n/messages/website/nl.json";
import pt from "@switch-to-eu/i18n/messages/website/pt.json";

// TypeScript fails here when a new locale has no banner text.
const texts: Record<Locale, LanguageBannerText> = {
  en: en.languageBanner,
  nl: nl.languageBanner,
  pt: pt.languageBanner,
};

const page = vi.hoisted(() => ({ locale: "en", pathname: "/about" }));

vi.mock("next-intl", () => ({ useLocale: () => page.locale }));
vi.mock("@switch-to-eu/i18n/navigation", () => ({
  usePathname: () => page.pathname,
  getPathname: ({ href, locale }: { href: string; locale: string }) =>
    `/${locale}${href === "/" ? "" : href}`,
}));

function setAlternates(path: string, available: readonly string[] = locales) {
  document.head.innerHTML = available
    .map(
      (l) =>
        `<link rel="alternate" hreflang="${l}" href="https://www.switch-to.eu/${l}${path}">`,
    )
    .join("");
}

function setBrowser(...languages: string[]) {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);
}

const banner = () => document.getElementById("language-banner");

beforeEach(() => {
  localStorage.clear();
  page.locale = "en";
  page.pathname = "/about";
  setAlternates("/about");
  window.history.replaceState(null, "", "/en/about");
});

afterEach(() => {
  vi.restoreAllMocks();
  document.head.innerHTML = "";
});

describe("LanguageSwitchBanner", () => {
  it.each([
    ["nl-BE", "nl", "Naar het Nederlands"],
    ["pt-BR", "pt", "Muda para português"],
  ])("speaks the language of a %s browser", (tag, locale, action) => {
    setBrowser(tag);
    render(<LanguageSwitchBanner texts={texts} />);
    expect(banner()).toHaveAttribute("lang", locale);
    expect(screen.getByRole("link", { name: action })).toHaveAttribute(
      "href",
      `/${locale}/about`,
    );
  });

  it("shows nothing when the language matches", () => {
    setBrowser("en-GB", "nl");
    render(<LanguageSwitchBanner texts={texts} />);
    expect(banner()).toBeNull();
  });

  it("shows nothing when the page is not in that language", () => {
    setBrowser("pt-PT");
    setAlternates("/about", ["en", "nl"]);
    render(<LanguageSwitchBanner texts={texts} />);
    expect(banner()).toBeNull();
  });

  it("ignores the tags of another page, and reacts when the tags change", async () => {
    setBrowser("nl");
    setAlternates("");
    render(<LanguageSwitchBanner texts={texts} />);
    expect(banner()).toBeNull();
    await act(async () => {
      setAlternates("/about");
      await Promise.resolve();
    });
    expect(banner()).not.toBeNull();
  });

  it("goes away when the visitor moves to the suggested locale", () => {
    setBrowser("nl");
    const { rerender } = render(<LanguageSwitchBanner texts={texts} />);
    expect(banner()).not.toBeNull();
    page.locale = "nl";
    rerender(<LanguageSwitchBanner texts={texts} />);
    expect(banner()).toBeNull();
  });

  it("keeps the query and the hash at the time of the click", () => {
    setBrowser("nl");
    render(<LanguageSwitchBanner texts={texts} />);
    window.history.replaceState(null, "", "/en/about?tab=pricing#team");
    const link = screen.getByRole("link");
    link.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(link);
    expect(link).toHaveAttribute("href", "/nl/about?tab=pricing#team");
  });

  it("remembers the dismissal", () => {
    setBrowser("nl");
    const { unmount } = render(<LanguageSwitchBanner texts={texts} />);
    fireEvent.click(screen.getByRole("button", { name: "Sluiten" }));
    expect(banner()).toBeNull();
    expect(localStorage.getItem(DISMISS_KEY)).not.toBeNull();
    unmount();
    render(<LanguageSwitchBanner texts={texts} />);
    expect(banner()).toBeNull();
  });

  it("still closes when the browser blocks storage", () => {
    setBrowser("nl");
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    render(<LanguageSwitchBanner texts={texts} />);
    fireEvent.click(screen.getByRole("button", { name: "Sluiten" }));
    expect(banner()).toBeNull();
  });
});
