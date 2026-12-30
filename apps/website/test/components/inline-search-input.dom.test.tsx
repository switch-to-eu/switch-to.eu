import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SearchResult } from "@/lib/types";
import { InlineSearchInput } from "@/components/InlineSearchInput";

// Mock next-intl
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, params?: Record<string, string>) => {
    const translations: Record<string, string> = {
      searchDefaultText: "Search services, guides, categories...",
      dropdownSearchResults: "Search Results",
      noResultsMessage: `No results found for "${params?.query ?? ""}"`,
      tryDifferentSearch: "Try a different search term or browse our categories",
    };
    return translations[key] ?? key;
  },
  useLocale: () => "nl",
}));

// Mock i18n navigation
vi.mock("@switch-to-eu/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

// Mock RegionBadge
vi.mock("@switch-to-eu/ui/components/region-badge", () => ({
  RegionBadge: ({ region }: { region: string }) => <span data-testid="region-badge">{region}</span>,
}));

const search = vi.hoisted(() => vi.fn<(input: unknown) => Promise<SearchResult[]>>());
vi.mock("@/lib/rpc-client", () => ({ rpc: { search } }));

beforeEach(() => {
  search.mockReset();
  search.mockResolvedValue([]);
});

describe("InlineSearchInput", () => {
  it("should NOT show 'no results' message while search is loading", async () => {
    // Make the search fetch hang (never resolve) to simulate loading
    let resolveSearch!: (results: SearchResult[]) => void;
    search.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSearch = resolve;
        }),
    );

    render(<InlineSearchInput animatePlaceholder={false} />);

    const input = screen.getByPlaceholderText("Search services, guides, categories...");

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "whatsapp" } });

    await waitFor(() => expect(search).toHaveBeenCalled(), { timeout: 1000 });

    expect(screen.queryByText(/No results found for/i)).not.toBeInTheDocument();

    resolveSearch([]);
  });

  it("should not render dropdown or call the API for queries shorter than 3 characters", async () => {
    render(<InlineSearchInput animatePlaceholder={false} />);

    const input = screen.getByPlaceholderText("Search services, guides, categories...");

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "cg" } });

    await new Promise((r) => setTimeout(r, 400));

    expect(search).not.toHaveBeenCalled();

    expect(screen.queryByText("Search Results")).not.toBeInTheDocument();
    expect(screen.queryByText(/No results found for/i)).not.toBeInTheDocument();
  });

  it("should not fetch anything on mount", async () => {
    render(<InlineSearchInput animatePlaceholder={false} />);

    await new Promise((r) => setTimeout(r, 100));

    expect(search).not.toHaveBeenCalled();
  });

  it("should show 'no results' message only after loading completes with empty results", async () => {
    render(<InlineSearchInput animatePlaceholder={false} />);

    const input = screen.getByPlaceholderText("Search services, guides, categories...");

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "xyznonexistent" } });

    await waitFor(
      () => {
        expect(screen.getByText(/No results found for/i)).toBeInTheDocument();
      },
      { timeout: 1000 },
    );
  });

  it("should show results when search returns matches", async () => {
    search.mockResolvedValue([
      {
        id: "signal",
        type: "service",
        title: "Signal",
        description: "Encrypted messaging",
        url: "/services/eu/signal",
        region: "eu",
      },
    ]);

    render(<InlineSearchInput animatePlaceholder={false} />);

    const input = screen.getByPlaceholderText("Search services, guides, categories...");

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "signal" } });

    await waitFor(
      () => {
        expect(screen.getByText("Signal")).toBeInTheDocument();
      },
      { timeout: 1000 },
    );

    expect(screen.queryByText(/No results found for/i)).not.toBeInTheDocument();
  });

  it("asks for results in the language of the page", async () => {
    render(<InlineSearchInput animatePlaceholder={false} />);

    fireEvent.change(screen.getByPlaceholderText("Search services, guides, categories..."), {
      target: { value: "signal" },
    });

    await waitFor(
      () =>
        expect(search).toHaveBeenCalledWith(
          expect.objectContaining({ query: "signal", locale: "nl" }),
        ),
      { timeout: 1000 },
    );
  });
});
