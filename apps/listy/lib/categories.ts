import type { CustomCategory, ListSettings } from "@/lib/types";

export const SHOPPING_CATEGORIES = [
  "produce",
  "bakery",
  "dairy",
  "meat",
  "pantry",
  "drinks",
  "snacks",
  "frozen",
  "household",
  "other",
] as const;

export type ShoppingCategory = (typeof SHOPPING_CATEGORIES)[number];

/**
 * Lists saved before `isDefault` existed hold the default names in the language
 * of the admin. These are the names from that time. Do not change them when a
 * translation changes.
 */
const SAVED_DEFAULT_LABELS: Record<ShoppingCategory, string[]> = {
  produce: ["Fruits & Vegetables", "Groente & Fruit", "Fruta e legumes"],
  bakery: ["Bread & Bakery", "Brood & Bakkerij", "Pão e pastelaria"],
  dairy: ["Dairy & Eggs", "Zuivel & Eieren", "Lacticínios e ovos"],
  meat: ["Meat & Fish", "Vlees & Vis", "Carne e peixe"],
  pantry: ["Pantry & Canned", "Voorraadkast & Conserven", "Mercearia e conservas"],
  drinks: ["Drinks", "Dranken", "Bebidas"],
  snacks: ["Snacks & Sweets", "Snacks & Snoep", "Snacks e doces"],
  frozen: ["Frozen", "Diepvries", "Congelados"],
  household: ["Household & Care", "Huishouden & Verzorging", "Casa e higiene"],
  other: ["Other", "Overig", "Outros"],
};

function isShoppingCategory(id: string): id is ShoppingCategory {
  return (SHOPPING_CATEGORIES as readonly string[]).includes(id);
}

/** Has this category still its default name, in any language? */
function hasDefaultName({ id, label, isDefault }: CustomCategory): boolean {
  if (!isShoppingCategory(id)) return false;
  return isDefault === true || SAVED_DEFAULT_LABELS[id].includes(label);
}

/**
 * The categories to show, with the default ones in the language of the reader.
 * A list without saved categories has the ten default ones.
 */
export function resolveCategories(
  settings: ListSettings,
  labels: Record<ShoppingCategory, string>,
): CustomCategory[] {
  if (!settings.categories?.length) {
    return SHOPPING_CATEGORIES.map((id) => ({ id, label: labels[id], isDefault: true }));
  }
  return settings.categories.map((category) =>
    hasDefaultName(category)
      ? { ...category, label: labels[category.id as ShoppingCategory], isDefault: true }
      : category,
  );
}

/** The category an item shows in. Items of a deleted category go to the last one. */
export function getItemCategory(
  itemCategory: string | undefined,
  categories: CustomCategory[],
): string | undefined {
  const known = categories.some((category) => category.id === itemCategory);
  return known ? itemCategory : categories.at(-1)?.id;
}

export const LIST_TYPES = ["plain", "shopping", "potluck", "custom"] as const;
export type ListType = (typeof LIST_TYPES)[number];

/** What each type switches on. "custom" is every other combination. */
export const TYPE_SETTINGS = {
  plain: { enableCategories: false, enableClaims: false },
  shopping: { enableCategories: true, enableClaims: false },
  potluck: { enableCategories: false, enableClaims: true },
} as const satisfies Record<Exclude<ListType, "custom">, ListSettings>;

/** Derive effective settings from preset + optional stored settings */
export function getListSettings(
  preset: string,
  settings?: ListSettings,
): ListSettings {
  if (settings) return settings;
  return { ...(preset === "shopping" || preset === "potluck" ? TYPE_SETTINGS[preset] : TYPE_SETTINGS.plain) };
}

/** The type that matches the settings now. The admin can change it after creation. */
export function getListType(settings: ListSettings): ListType {
  if (settings.enableCategories && settings.enableClaims) return "custom";
  if (settings.enableCategories) return "shopping";
  return settings.enableClaims ? "potluck" : "plain";
}
