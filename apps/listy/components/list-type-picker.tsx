"use client";

import { ListChecks, ShoppingCart, SlidersHorizontal, Users, type LucideIcon } from "lucide-react";
import { cn } from "@switch-to-eu/ui/lib/utils";
import type { ListType } from "@/lib/categories";

const TYPE_ICONS: Record<ListType, LucideIcon> = {
  plain: ListChecks,
  shopping: ShoppingCart,
  potluck: Users,
  custom: SlidersHorizontal,
};

interface ListTypePickerProps<T extends ListType> {
  /** Name of the radio group. Must be unique on the page. */
  name: string;
  label: string;
  options: { type: T; title: string; description?: string }[];
  value: T;
  // eslint-disable-next-line no-unused-vars
  onChange: (type: T) => void;
  className?: string;
}

export function ListTypePicker<T extends ListType>({
  name,
  label,
  options,
  value,
  onChange,
  className,
}: ListTypePickerProps<T>) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 font-semibold">{label}</legend>
      <div className={cn("grid gap-3", className)}>
        {options.map(({ type, title, description }) => {
          const Icon: LucideIcon = TYPE_ICONS[type];
          return (
            <label
              key={type}
              className={cn(
                "relative flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-input bg-card px-4 py-3 transition-colors",
                "hover:border-tool-primary has-checked:border-tool-primary has-checked:bg-tool-surface/30 has-checked:ring-1 has-checked:ring-tool-primary",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring",
              )}
            >
              <input
                type="radio"
                name={name}
                value={type}
                checked={value === type}
                onChange={() => onChange(type)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-input bg-card peer-checked:border-tool-primary peer-checked:[&>span]:bg-tool-primary"
              >
                <span className="size-2.5 rounded-full" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{title}</span>
                {description && (
                  <span className="block text-sm text-muted-foreground">{description}</span>
                )}
              </span>
              <Icon aria-hidden="true" className="size-5 shrink-0 text-tool-primary" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
