import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { SearchInput } from "@/components/SearchInput";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));

vi.mock("@switch-to-eu/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

// cmdk needs these browser APIs, and jsdom does not have them
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView = vi.fn();

function renderPage() {
  render(
    <>
      <input data-testid="input" />
      <textarea data-testid="textarea" />
      <div data-testid="editable" contentEditable suppressContentEditableWarning>
        <span data-testid="editable-child">text</span>
      </div>
      <SearchInput />
    </>
  );
}

describe("SearchInput keyboard shortcuts", () => {
  it("opens the search dialog when / is pressed on the page", () => {
    renderPage();

    fireEvent.keyDown(document.body, { key: "/" });

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it.each(["input", "textarea", "editable", "editable-child"])(
    "lets the user type / in a text field (%s)",
    (testId) => {
      renderPage();

      // fireEvent returns false when a handler calls preventDefault()
      const notPrevented = fireEvent.keyDown(screen.getByTestId(testId), {
        key: "/",
      });

      expect(notPrevented).toBe(true);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    }
  );

  it("opens the search dialog with Cmd+K from a text field", () => {
    renderPage();

    fireEvent.keyDown(screen.getByTestId("textarea"), {
      key: "k",
      metaKey: true,
    });

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
