"use client";

import { useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  MeasuringStrategy,
  pointerWithin,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
  type DragEndEvent,
} from "@dnd-kit/core";
import { Button } from "@switch-to-eu/ui/components/button";
import { cn } from "@switch-to-eu/ui/lib/utils";
import { ListItem, type ItemActions } from "@components/list-item";
import type { DecryptedItem } from "@hooks/use-list";
import { getItemCategory } from "@/lib/categories";
import type { CustomCategory } from "@/lib/types";

interface CategorySectionsProps {
  items: DecryptedItem[];
  categories: CustomCategory[];
  actions: ItemActions;
  claimName?: string;
  // eslint-disable-next-line no-unused-vars
  onAddTo: (categoryId: string) => void;
}

// Dragging works with the mouse only, and the menu of an item does the same.
// So a screen reader gets no instructions and no messages about it.
const silentDragging = {
  announcements: {
    onDragStart: () => undefined,
    onDragOver: () => undefined,
    onDragEnd: () => undefined,
    onDragCancel: () => undefined,
  },
  screenReaderInstructions: { draggable: "" },
};

/** One card for each category that has items. */
export function CategorySections({
  items,
  categories,
  actions,
  claimName,
  onAddTo,
}: CategorySectionsProps) {
  const [draggedItem, setDraggedItem] = useState<DecryptedItem | null>(null);

  const itemsByCategory = useMemo(() => {
    const map = new Map<string, DecryptedItem[]>(categories.map(({ id }) => [id, []]));
    for (const item of items) {
      map.get(getItemCategory(item.category, categories) ?? "")?.push(item);
    }
    return map;
  }, [items, categories]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggedItem(null);
    const item = items.find((i) => i.id === active.id);
    if (!item || !over || over.id === getItemCategory(item.category, categories)) return;
    actions.onMove(item, String(over.id));
  };

  const emptyCategories = categories.filter(({ id }) => !itemsByCategory.get(id)?.length);

  return (
    <DndContext
      id="listy-categories"
      sensors={sensors}
      collisionDetection={pointerWithin}
      // The empty categories appear after the drag starts, so measure during it
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      autoScroll={{ threshold: { x: 0, y: 0.08 } }}
      accessibility={silentDragging}
      onDragStart={({ active }) =>
        setDraggedItem(items.find((i) => i.id === active.id) ?? null)
      }
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDraggedItem(null)}
    >
      <div className="space-y-3">
        {categories.map((category) => {
          const categoryItems = itemsByCategory.get(category.id) ?? [];
          if (categoryItems.length === 0) return null;
          return (
            <CategoryCard
              key={category.id}
              category={category}
              categories={categories}
              items={categoryItems}
              actions={actions}
              claimName={claimName}
              onAddTo={onAddTo}
            />
          );
        })}

        {draggedItem && emptyCategories.length > 0 && (
          <div aria-hidden="true" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {emptyCategories.map((category) => (
              <EmptyCategory key={category.id} category={category} />
            ))}
          </div>
        )}
      </div>

      <DragOverlay>
        {draggedItem && (
          <div className="rounded-2xl border border-tool-primary bg-card p-3 text-sm wrap-anywhere">
            {draggedItem.text}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function CategoryCard({
  category,
  categories,
  items,
  actions,
  claimName,
  onAddTo,
}: Omit<CategorySectionsProps, "items"> & {
  category: CustomCategory;
  items: DecryptedItem[];
}) {
  const t = useTranslations("ListPage");
  const { setNodeRef, isOver } = useDroppable({ id: category.id });

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={`category-${category.id}`}
      className={cn(
        "overflow-clip rounded-3xl border border-black/10 bg-card",
        isOver && "border-tool-primary",
      )}
    >
      <div className="flex items-center gap-3 bg-tool-surface/30 py-0.5 pr-1.5 pl-4">
        <h2
          id={`category-${category.id}`}
          className="min-w-0 flex-1 font-sans text-sm font-semibold text-tool-primary wrap-anywhere"
        >
          {category.label}
        </h2>
        <span className="text-sm text-muted-foreground tabular-nums">
          {items.filter((item) => item.completed).length}/{items.length}
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onAddTo(category.id)}
          aria-label={t("addToCategory", { category: category.label })}
          className="size-11 text-tool-primary md:size-9"
        >
          <Plus aria-hidden="true" />
        </Button>
      </div>
      <ul className="divide-y divide-black/10">
        {items.map((item) => (
          <DraggableItem
            key={item.id}
            item={item}
            actions={actions}
            claimName={claimName}
            category={{ options: categories, value: category.id }}
          />
        ))}
      </ul>
    </section>
  );
}

function DraggableItem(props: React.ComponentProps<typeof ListItem>) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: props.item.id });

  return (
    <li ref={setNodeRef}>
      <ListItem {...props} dragListeners={listeners} isDragging={isDragging} />
    </li>
  );
}

function EmptyCategory({ category }: { category: CustomCategory }) {
  const { setNodeRef, isOver } = useDroppable({ id: category.id });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex min-h-14 items-center justify-center rounded-2xl border border-dashed border-input p-2 text-center text-sm text-muted-foreground",
        isOver && "border-tool-primary bg-tool-surface/50 text-tool-primary",
      )}
    >
      {category.label}
    </div>
  );
}
