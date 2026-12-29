import { describe, it, expect } from "vitest";
import {
  SHOPPING_CATEGORIES,
  TYPE_SETTINGS,
  getItemCategory,
  getListSettings,
  getListType,
  resolveCategories,
  type ShoppingCategory,
} from "@/lib/categories";
import { applyChange, type DecryptedList } from "@/lib/list-state";
import en from "@switch-to-eu/i18n/messages/listy/en.json";
import nl from "@switch-to-eu/i18n/messages/listy/nl.json";

const enLabels: Record<ShoppingCategory, string> = en.ListPage.categories;
const nlLabels: Record<ShoppingCategory, string> = nl.ListPage.categories;

describe("resolveCategories", () => {
  it("gives a new shopping list the ten default categories", () => {
    expect(resolveCategories(TYPE_SETTINGS.shopping, nlLabels).map((c) => c.id)).toEqual([
      ...SHOPPING_CATEGORIES,
    ]);
  });

  it("keeps the default categories when the admin adds one", () => {
    const list = { preset: "shopping", items: [] as unknown[] } as DecryptedList;
    const result = applyChange(list, {
      type: "settings",
      update: (s) => ({
        ...s,
        categories: [...resolveCategories(s, enLabels), { id: "x", label: "Pharmacy" }],
      }),
    });
    expect(result.settings?.categories).toHaveLength(11);
  });

  it("shows default categories in the language of the reader", () => {
    const saved = resolveCategories(TYPE_SETTINGS.shopping, enLabels);
    const read = resolveCategories({ ...TYPE_SETTINGS.shopping, categories: saved }, nlLabels);
    expect(read[2]!.label).toBe(nlLabels.dairy);
  });

  it("translates the names that lists saved before this change hold", () => {
    const [category] = resolveCategories(
      {
        ...TYPE_SETTINGS.shopping,
        categories: [{ id: "produce", label: "Groente & Fruit" }],
      },
      enLabels,
    );
    expect(category!.label).toBe(enLabels.produce);
  });

  it("keeps a name that the admin chose", () => {
    const categories = [
      { id: "produce", label: "Market" },
      { id: "x1", label: "Pharmacy" },
    ];
    expect(resolveCategories({ ...TYPE_SETTINGS.shopping, categories }, nlLabels)).toEqual(
      categories,
    );
  });
});

describe("getItemCategory", () => {
  const categories = [
    { id: "a", label: "A" },
    { id: "b", label: "B" },
  ];

  it("puts items without a known category in the last one", () => {
    expect(getItemCategory("a", categories)).toBe("a");
    expect(getItemCategory("deleted", categories)).toBe("b");
    expect(getItemCategory(undefined, categories)).toBe("b");
  });
});

describe("list type", () => {
  it("comes from the settings and not from the type at creation", () => {
    expect(getListType(getListSettings("shopping"))).toBe("shopping");
    expect(getListType(getListSettings("shopping", TYPE_SETTINGS.potluck))).toBe("potluck");
    expect(getListType({ enableCategories: true, enableClaims: true })).toBe("custom");
  });

  it("keeps saved categories when the type changes and changes back", () => {
    const categories = [{ id: "x1", label: "Pharmacy" }];
    const potluck = { ...TYPE_SETTINGS.shopping, categories, ...TYPE_SETTINGS.potluck };
    expect({ ...potluck, ...TYPE_SETTINGS.shopping }.categories).toEqual(categories);
  });
});
