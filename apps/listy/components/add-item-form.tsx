"use client";

import { useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@switch-to-eu/ui/components/select";
import type { CustomCategory } from "@/lib/types";

interface AddItemFormProps {
  /** Resolves to false when the item was not saved */
  // eslint-disable-next-line no-unused-vars
  onAdd: (text: string) => Promise<boolean>;
  inputRef: RefObject<HTMLInputElement | null>;
  /** Only for a list with categories */
  category?: {
    options: CustomCategory[];
    value: string;
    // eslint-disable-next-line no-unused-vars
    onChange: (id: string) => void;
  };
}

export function AddItemForm({ onAdd, inputRef, category }: AddItemFormProps) {
  const t = useTranslations("ListPage");
  const [text, setText] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    inputRef.current?.focus();
    const added = text.trim();
    if (!added) return;
    // Empty the field first: the user can type the next item while this one is sent
    setText("");
    if (!(await onAdd(added))) {
      setText((current) => current || added);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap gap-2 p-3">
      <Input
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={t("addItem")}
        placeholder={t("addItemPlaceholder")}
        maxLength={500}
        autoComplete="off"
        enterKeyHint="done"
        className={category ? "basis-full sm:flex-1 sm:basis-0" : "flex-1 basis-0"}
      />
      {category && (
        <Select value={category.value} onValueChange={category.onChange}>
          <SelectTrigger
            aria-label={t("categorySelect")}
            className="min-w-0 flex-1 sm:w-52 sm:flex-none"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {category.options.map(({ id, label }) => (
              <SelectItem key={id} value={id} className="max-md:min-h-11">
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <Button type="submit">
        <Plus aria-hidden="true" />
        {t("add")}
      </Button>
    </form>
  );
}
