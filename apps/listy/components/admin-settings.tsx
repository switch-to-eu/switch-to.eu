"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { nanoid } from "nanoid";
import { toast } from "sonner";
import { Plus, Pencil, Check, Trash2, X } from "lucide-react";

import { Switch } from "@switch-to-eu/ui/components/switch";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import { ConfirmDialog } from "@components/confirm-dialog";
import { ListTypePicker } from "@components/list-type-picker";
import type { DecryptedItem } from "@hooks/use-list";
import {
  LIST_TYPES,
  TYPE_SETTINGS,
  getItemCategory,
  getListType,
  resolveCategories,
  type ListType,
  type ShoppingCategory,
} from "@/lib/categories";
import type { SettingsUpdater } from "@/lib/list-state";
import type { CustomCategory, ListSettings } from "@/lib/types";

interface AdminSettingsProps {
  settings: ListSettings;
  items: DecryptedItem[];
  categoryLabels: Record<ShoppingCategory, string>;
  // eslint-disable-next-line no-unused-vars
  onUpdate: (update: SettingsUpdater) => void;
}

export function AdminSettings({
  settings,
  items,
  categoryLabels,
  onUpdate,
}: AdminSettingsProps) {
  const t = useTranslations("ListPage");

  const listType = getListType(settings);
  const [isCustomOpen, setIsCustomOpen] = useState(listType === "custom");
  const activeType = isCustomOpen ? "custom" : listType;

  const handleTypeChange = (type: ListType) => {
    setIsCustomOpen(type === "custom");
    // "Custom" only opens the switches. The other types keep the saved
    // categories, so they are back when the admin changes the type again.
    if (type !== "custom") onUpdate((current) => ({ ...current, ...TYPE_SETTINGS[type] }));
  };

  // eslint-disable-next-line no-unused-vars
  const updateCategories = (change: (categories: CustomCategory[]) => CustomCategory[]) =>
    onUpdate((current) => ({
      ...current,
      categories: change(resolveCategories(current, categoryLabels)),
    }));

  return (
    <div className="space-y-6 p-5">
      <h2 className="font-heading text-2xl uppercase text-tool-primary">
        {t("settings.title")}
      </h2>

      <ListTypePicker
        name="settings-type"
        label={t("settings.presetLabel")}
        options={LIST_TYPES.map((type) => ({ type, title: t(`presets.${type}`) }))}
        value={activeType}
        onChange={handleTypeChange}
        className="sm:grid-cols-2"
      />

      {isCustomOpen && (
        <div className="space-y-4">
          <SwitchRow
            id="enable-categories"
            label={t("settings.enableCategories")}
            checked={settings.enableCategories}
            onChange={(enableCategories) =>
              onUpdate((current) => ({ ...current, enableCategories }))
            }
          />
          <SwitchRow
            id="enable-claims"
            label={t("settings.enableClaims")}
            checked={settings.enableClaims}
            onChange={(enableClaims) => onUpdate((current) => ({ ...current, enableClaims }))}
          />
        </div>
      )}

      {settings.enableCategories && (
        <CategoryManager
          categories={resolveCategories(settings, categoryLabels)}
          items={items}
          onUpdate={updateCategories}
        />
      )}
    </div>
  );
}

function SwitchRow({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  // eslint-disable-next-line no-unused-vars
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="flex-1 cursor-pointer py-1 text-sm">
        {label}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

const iconButtonClass = "size-11 text-muted-foreground md:size-9";

function CategoryManager({
  categories,
  items,
  onUpdate,
}: {
  categories: CustomCategory[];
  items: DecryptedItem[];
  // eslint-disable-next-line no-unused-vars
  onUpdate: (change: (categories: CustomCategory[]) => CustomCategory[]) => void;
}) {
  const t = useTranslations("ListPage");
  const [newLabel, setNewLabel] = useState("");
  const [editing, setEditing] = useState<{ id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState<CustomCategory | null>(null);

  const countItems = (id: string) =>
    items.filter((item) => getItemCategory(item.category, categories) === id).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    const category = { id: nanoid(8), label };
    onUpdate((current) => [...current, category]);
    setNewLabel("");
  };

  const handleRename = (e: React.FormEvent) => {
    e.preventDefault();
    const label = editing?.label.trim();
    const id = editing?.id;
    if (!label) return;
    setEditing(null);
    if (label === categories.find((c) => c.id === id)?.label) return;
    onUpdate((current) => current.map((c) => (c.id === id ? { id: c.id, label } : c)));
  };

  const deleteCategory = (category: CustomCategory) => {
    const index = categories.findIndex((c) => c.id === category.id);
    onUpdate((current) => current.filter((c) => c.id !== category.id));
    toast(t("settings.categoryDeleted", { category: category.label }), {
      action: {
        label: t("undo"),
        onClick: () =>
          onUpdate((current) =>
            current.some((c) => c.id === category.id)
              ? current
              : [...current.slice(0, index), category, ...current.slice(index)],
          ),
      },
    });
  };

  const handleDelete = (category: CustomCategory) => {
    if (countItems(category.id) > 0) setDeleting(category);
    else deleteCategory(category);
  };

  // Where the items of the category in the dialog go
  const target = deleting && categories.filter((c) => c.id !== deleting.id).at(-1);

  return (
    <div>
      <h3 className="mb-3 font-sans font-semibold">{t("settings.categoriesTitle")}</h3>
      <ul className="divide-y divide-black/10 rounded-2xl border border-black/10">
        {categories.map((category) => (
          <li key={category.id}>
            {editing?.id === category.id ? (
              <form onSubmit={handleRename} className="flex items-center gap-1 px-2 py-1">
                <Input
                  autoFocus
                  value={editing.label}
                  onChange={(e) => setEditing({ id: category.id, label: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setEditing(null);
                  }}
                  aria-label={t("settings.categoryName")}
                  maxLength={100}
                  className="flex-1"
                />
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon"
                  disabled={!editing.label.trim()}
                  aria-label={t("settings.save")}
                  className="size-11 text-tool-primary md:size-9"
                >
                  <Check aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditing(null)}
                  aria-label={t("cancel")}
                  className={iconButtonClass}
                >
                  <X aria-hidden="true" />
                </Button>
              </form>
            ) : (
              <div className="flex items-center gap-1 py-0.5 pr-1.5 pl-4">
                <span className="min-w-0 flex-1 text-sm wrap-anywhere">{category.label}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditing({ id: category.id, label: category.label })}
                  aria-label={t("settings.renameCategory", { category: category.label })}
                  className={iconButtonClass}
                >
                  <Pencil aria-hidden="true" />
                </Button>
                {categories.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(category)}
                    aria-label={t("settings.deleteCategory", { category: category.label })}
                    className={iconButtonClass}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      <form onSubmit={handleAdd} className="mt-3 flex gap-2">
        <Input
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          aria-label={t("settings.addCategoryLabel")}
          placeholder={t("settings.addCategory")}
          maxLength={100}
          className="flex-1"
        />
        <Button type="submit" variant="outline">
          <Plus aria-hidden="true" />
          {t("add")}
        </Button>
      </form>

      {deleting && target && (
        <ConfirmDialog
          title={t("settings.deleteCategoryTitle", { category: deleting.label })}
          description={t("settings.deleteCategoryDescription", {
            count: countItems(deleting.id),
            target: target.label,
          })}
          confirmLabel={t("confirmDelete")}
          onConfirm={() => deleteCategory(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
