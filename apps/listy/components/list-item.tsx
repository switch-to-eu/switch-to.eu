"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, EllipsisVertical, GripVertical, Hand, Pencil, Trash2, X } from "lucide-react";
import type { DraggableSyntheticListeners } from "@dnd-kit/core";
import { Checkbox } from "@switch-to-eu/ui/components/checkbox";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@switch-to-eu/ui/components/dropdown-menu";
import { cn } from "@switch-to-eu/ui/lib/utils";
import type { DecryptedItem } from "@hooks/use-list";
import type { CustomCategory } from "@/lib/types";

export interface ItemActions {
  onToggle: (item: DecryptedItem) => void;
  /** Resolves to false when the text was not saved */
  onEdit: (item: DecryptedItem, previousText: string, text: string) => Promise<boolean>;
  onRemove: (item: DecryptedItem) => void;
  onClaim: (item: DecryptedItem) => void;
  onUnclaim: (item: DecryptedItem) => void;
  onRemoveClaimOfOther: (item: DecryptedItem) => void;
  onMove: (item: DecryptedItem, category: string) => void;
}

interface ListItemProps {
  item: DecryptedItem;
  actions: ItemActions;
  /** Name of the user on this list. Undefined when the list has no claims. */
  claimName?: string;
  /** Only for a list with categories */
  category?: { options: CustomCategory[]; value: string };
  dragListeners?: DraggableSyntheticListeners;
  isDragging?: boolean;
}

export function getCheckboxId(itemId: string): string {
  return `item-${itemId}`;
}

const menuItemClass = "max-md:min-h-11";
const iconButtonClass = "size-11 text-muted-foreground md:size-9";

export function ListItem({
  item,
  actions,
  claimName,
  category,
  dragListeners,
  isDragging,
}: ListItemProps) {
  const t = useTranslations("ListPage");
  /** Text in the edit field, or null when the item is not being edited */
  const [draft, setDraft] = useState<string | null>(null);
  /** Text at the start of the edit. A live update can change `item.text` during the edit. */
  const editBase = useRef<string | null>(null);
  const isStartingEdit = useRef(false);

  const hasClaims = claimName !== undefined;
  const isMine = !!item.claimedBy && item.claimedBy === claimName;
  const checkboxId = getCheckboxId(item.id);

  const stopEditing = () => {
    setDraft(null);
    requestAnimationFrame(() => document.getElementById(checkboxId)?.focus());
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft?.trim();
    if (!text) return;
    stopEditing();
    const previousText = editBase.current ?? item.text;
    if (text === previousText) return;
    if (await actions.onEdit(item, previousText, text)) return;
    // The user saw the error, so the next save starts from the current text.
    editBase.current = null;
    setDraft(text);
  };

  if (draft !== null) {
    return (
      <form onSubmit={saveEdit} className="flex items-center gap-1 px-3 py-1.5">
        <Input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") stopEditing();
          }}
          aria-label={t("editItemLabel", { item: item.text })}
          maxLength={500}
          autoComplete="off"
          className="flex-1"
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          disabled={!draft.trim()}
          aria-label={t("saveItem")}
          className="size-11 text-tool-primary md:size-9"
        >
          <Check aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={stopEditing}
          aria-label={t("cancel")}
          className={iconButtonClass}
        >
          <X aria-hidden="true" />
        </Button>
      </form>
    );
  }

  return (
    <div className={cn("flex items-center gap-1 pr-1.5 pl-3", isDragging && "opacity-50")}>
      {dragListeners && (
        // For the mouse only. With touch or a keyboard, use "Move to" in the menu.
        <span
          aria-hidden="true"
          className="hidden size-6 shrink-0 cursor-grab items-center justify-center text-muted-foreground active:cursor-grabbing pointer-fine:flex"
          {...dragListeners}
        >
          <GripVertical className="size-4" />
        </span>
      )}

      <Checkbox
        id={checkboxId}
        checked={item.completed}
        onCheckedChange={() => actions.onToggle(item)}
        className="size-5 rounded-[5px] border-2"
      />

      <label
        htmlFor={checkboxId}
        className="flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col justify-center py-2.5 pl-2 text-sm"
      >
        <span
          className={cn(
            "wrap-anywhere",
            item.completed && "text-muted-foreground line-through",
          )}
        >
          {item.text}
        </span>
        {hasClaims && item.claimedBy && (
          <span className="mt-1 w-fit rounded-xl bg-tool-surface/50 px-2.5 py-0.5 text-xs font-medium text-tool-primary wrap-anywhere">
            {t("claimedBy", { name: item.claimedBy })}
          </span>
        )}
      </label>

      {hasClaims && !item.completed && !item.claimedBy && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => actions.onClaim(item)}
          aria-label={t("claimLabel", { item: item.text })}
          className="border-tool-primary text-tool-primary max-md:my-1 max-md:h-11 max-md:px-4"
        >
          <Hand aria-hidden="true" />
          {t("claim")}
        </Button>
      )}
      {hasClaims && !item.completed && isMine && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => actions.onUnclaim(item)}
          aria-label={t("unclaimLabel", { item: item.text })}
          className="text-muted-foreground max-md:h-11"
        >
          {t("unclaim")}
        </Button>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("itemActions", { item: item.text })}
            className={iconButtonClass}
          >
            <EllipsisVertical aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-44"
          onCloseAutoFocus={(e) => {
            // The edit field has the focus now, so do not give it back to the menu button
            if (isStartingEdit.current) e.preventDefault();
            isStartingEdit.current = false;
          }}
        >
          <DropdownMenuItem
            className={menuItemClass}
            onSelect={() => {
              isStartingEdit.current = true;
              editBase.current = item.text;
              setDraft(item.text);
            }}
          >
            <Pencil aria-hidden="true" />
            {t("editItem")}
          </DropdownMenuItem>
          {hasClaims && item.claimedBy && !isMine && (
            <DropdownMenuItem
              className={cn(menuItemClass, "max-w-72 wrap-anywhere")}
              onSelect={() => actions.onRemoveClaimOfOther(item)}
            >
              <Hand aria-hidden="true" />
              {t("removeClaim", { name: item.claimedBy })}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            variant="destructive"
            className={menuItemClass}
            onSelect={() => actions.onRemove(item)}
          >
            <Trash2 aria-hidden="true" />
            {t("removeItem")}
          </DropdownMenuItem>
          {category && category.options.length > 1 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{t("moveTo")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                aria-label={t("moveTo")}
                value={category.value}
                onValueChange={(id) => actions.onMove(item, id)}
              >
                {category.options.map(({ id, label }) => (
                  <DropdownMenuRadioItem key={id} value={id} className={menuItemClass}>
                    {label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
