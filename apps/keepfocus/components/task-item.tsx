"use client";

import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, GripVertical, Trash2 } from 'lucide-react';
import { Button } from '@switch-to-eu/ui/components/button';
import { Input } from '@switch-to-eu/ui/components/input';
import { cn } from '@switch-to-eu/ui/lib/utils';
import { useTranslations } from 'next-intl';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { MAX_TASK_LENGTH } from '../lib/types';

interface TaskItemProps {
  id: string;
  description: string;
  completed: boolean;
  onToggleComplete: () => void;
  onUpdate?: (description: string) => void;
  onDelete: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

const ICON_BUTTON_CLASS =
  'size-11 text-muted-foreground hover:text-tool-primary md:size-10';

export function TaskItem({
  id,
  description,
  completed,
  onToggleComplete,
  onUpdate,
  onDelete,
  onMoveUp,
  onMoveDown,
}: TaskItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(description);
  const descriptionRef = useRef<HTMLButtonElement>(null);
  const shouldReturnFocus = useRef(false);
  const t = useTranslations('pomodoro.tasks');

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id,
    disabled: completed,
    attributes: { roleDescription: t('drag.role') },
  });

  useEffect(() => {
    if (!isEditing && shouldReturnFocus.current) {
      shouldReturnFocus.current = false;
      descriptionRef.current?.focus();
    }
  }, [isEditing]);

  const startEditing = () => {
    setEditValue(description);
    setIsEditing(true);
  };

  const save = () => {
    const newDescription = editValue.trim();
    if (newDescription && newDescription !== description) onUpdate?.(newDescription);
    setIsEditing(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    // Enter also confirms a character in an input method editor
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      // The focus moves to the task button, which would take this key as a click
      event.preventDefault();
      shouldReturnFocus.current = true;
      save();
    }
    if (event.key === 'Escape') {
      shouldReturnFocus.current = true;
      setIsEditing(false);
    }
  };

  // The move buttons are part of the edit mode, so focus on them does not end it
  const handleBlur = (event: React.FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) save();
  };

  // Safari does not focus a clicked button, so the blur would end the edit mode before the click
  const keepInputFocus = (event: React.MouseEvent) => event.preventDefault();

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "flex items-center rounded-2xl border border-black/10 bg-card p-1",
        isDragging && "relative z-10 border-tool-primary"
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={completed}
        aria-label={t('completeTask', { task: description })}
        onClick={onToggleComplete}
        className="group focus-ring grid size-11 shrink-0 cursor-pointer place-items-center rounded-full"
      >
        <span
          className={cn(
            "grid size-6 place-items-center rounded-full border-2 border-tool-primary transition-colors",
            completed
              ? "bg-tool-primary text-tool-primary-foreground"
              : "group-hover:bg-tool-primary/10"
          )}
        >
          {completed && <Check className="size-3.5" strokeWidth={3} />}
        </span>
      </button>

      {isEditing ? (
        <div className="flex min-w-0 flex-1 items-center gap-1" onBlur={handleBlur}>
          <Input
            aria-label={t('editTask', { task: description })}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={MAX_TASK_LENGTH}
            autoFocus
          />
          {/* For people who cannot drag. aria-disabled keeps the focus at the end of the list. */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onMouseDown={keepInputFocus}
            onClick={onMoveUp}
            aria-disabled={!onMoveUp}
            className={cn(ICON_BUTTON_CLASS, !onMoveUp && "opacity-40")}
            aria-label={t('moveUp')}
            title={t('moveUp')}
          >
            <ArrowUp />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onMouseDown={keepInputFocus}
            onClick={onMoveDown}
            aria-disabled={!onMoveDown}
            className={cn(ICON_BUTTON_CLASS, !onMoveDown && "opacity-40")}
            aria-label={t('moveDown')}
            title={t('moveDown')}
          >
            <ArrowDown />
          </Button>
        </div>
      ) : (
        <>
          {completed ? (
            <p className="min-w-0 flex-1 px-2 py-2.5 text-sm text-muted-foreground line-through [overflow-wrap:anywhere]">
              {description}
            </p>
          ) : (
            <button
              ref={descriptionRef}
              type="button"
              onClick={startEditing}
              aria-label={t('editTask', { task: description })}
              className="focus-ring min-h-11 min-w-0 flex-1 cursor-text rounded-xl px-2 py-2.5 text-start text-sm [overflow-wrap:anywhere]"
            >
              {description}
            </button>
          )}

          {!completed && (
            <Button
              ref={setActivatorNodeRef}
              type="button"
              variant="ghost"
              size="icon"
              className={cn(ICON_BUTTON_CLASS, "cursor-grab touch-none active:cursor-grabbing")}
              {...attributes}
              {...listeners}
              aria-label={t('drag.label', { task: description })}
            >
              <GripVertical />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onDelete}
            className={cn(ICON_BUTTON_CLASS, "hover:text-destructive")}
            aria-label={t('deleteTask', { task: description })}
          >
            <Trash2 />
          </Button>
        </>
      )}
    </li>
  );
}
