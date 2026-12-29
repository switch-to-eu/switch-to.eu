"use client";

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@switch-to-eu/ui/components/button';
import { Input } from '@switch-to-eu/ui/components/input';
import { cn } from '@switch-to-eu/ui/lib/utils';
import { TaskItem } from './task-item';
import { useTasks, type RemovedTask } from '../hooks/use-tasks';
import { MAX_TASK_LENGTH } from '../lib/types';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';

export function TodoList() {
  const t = useTranslations('pomodoro.tasks');
  const [newTask, setNewTask] = useState('');
  const [showCompleted, setShowCompleted] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const {
    tasks,
    isLoading,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    clearCompleted,
    restoreTasks,
    reorderTasks,
  } = useTasks();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Require 8px movement before drag starts
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const activeTasks = tasks.filter(task => !task.completed);
  const completedTasks = tasks.filter(task => task.completed);
  const charactersRemaining = MAX_TASK_LENGTH - newTask.length;

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    reorderTasks(
      activeTasks.findIndex(task => task.id === active.id),
      activeTasks.findIndex(task => task.id === over.id)
    );
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    addTask(newTask);
    setNewTask('');
  };

  // The button with the focus leaves the page together with its task
  const focusHeading = () => headingRef.current?.focus({ preventScroll: true });

  const handleToggle = (id: string) => {
    toggleTask(id);
    focusHeading();
  };

  const offerUndo = (removed: RemovedTask[], message: string) => {
    focusHeading();
    toast(message, {
      action: { label: t('undo'), onClick: () => restoreTasks(removed) },
    });
  };

  const positionOf = (id: UniqueIdentifier) => ({
    position: activeTasks.findIndex(task => task.id === id) + 1,
    total: activeTasks.length,
  });

  return (
    <section
      aria-labelledby="tasks-heading"
      className="rounded-3xl border border-black/10 bg-card p-4 sm:p-8"
    >
      <h2
        id="tasks-heading"
        ref={headingRef}
        tabIndex={-1}
        className="mb-4 px-1 font-heading text-3xl uppercase text-tool-primary outline-none sm:px-0"
      >
        {t('title')}
      </h2>

      <form onSubmit={handleAddTask} className="flex gap-2">
        <Input
          aria-label={t('addTask')}
          placeholder={t('placeholder')}
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
          maxLength={MAX_TASK_LENGTH}
          className="flex-1 rounded-full px-4"
        />
        <Button
          type="submit"
          size="icon"
          className="size-(--control-height)"
          aria-label={t('addTask')}
          title={t('addTask')}
        >
          <Plus className="size-5" />
        </Button>
      </form>

      {charactersRemaining <= 20 && (
        <p className="mt-2 px-4 text-sm text-muted-foreground">
          {t('charactersRemaining', { count: charactersRemaining })}
        </p>
      )}

      {isLoading ? (
        <p className="py-8 text-center text-muted-foreground">{t('loading')}</p>
      ) : activeTasks.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <p className="text-lg text-tool-primary">
            {t(completedTasks.length > 0 ? 'allDone' : 'empty')}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(completedTasks.length > 0 ? 'allDoneHint' : 'emptyHint')}
          </p>
        </div>
      ) : (
        <DndContext
          id="tasks"
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
          accessibility={{
            screenReaderInstructions: { draggable: t('drag.instructions') },
            announcements: {
              onDragStart: ({ active }) => t('drag.lifted', positionOf(active.id)),
              onDragOver: ({ active, over }) => t('drag.moved', positionOf((over ?? active).id)),
              onDragEnd: ({ active, over }) => t('drag.dropped', positionOf((over ?? active).id)),
              onDragCancel: () => t('drag.cancelled'),
            },
          }}
        >
          <SortableContext
            items={activeTasks.map(task => task.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="mt-4 space-y-2">
              {activeTasks.map((task, index) => (
                <TaskItem
                  key={task.id}
                  id={task.id}
                  description={task.description}
                  completed={false}
                  onToggleComplete={() => handleToggle(task.id)}
                  onUpdate={(description) => updateTask(task.id, description)}
                  onDelete={() => offerUndo(deleteTask(task.id), t('deleted'))}
                  onMoveUp={index > 0 ? () => reorderTasks(index, index - 1) : undefined}
                  onMoveDown={
                    index < activeTasks.length - 1
                      ? () => reorderTasks(index, index + 1)
                      : undefined
                  }
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      {completedTasks.length > 0 && (
        <div className="mt-4 border-t border-black/10 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowCompleted(!showCompleted)}
              aria-expanded={showCompleted}
              aria-controls="completed-tasks"
              className="text-tool-primary"
            >
              <ChevronDown className={cn("transition-transform", !showCompleted && "-rotate-90")} />
              {t('completed', { count: completedTasks.length })}
            </Button>
            {showCompleted && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  const removed = clearCompleted();
                  offerUndo(removed, t('cleared', { count: removed.length }));
                }}
              >
                <Trash2 />
                {t('clearCompleted')}
              </Button>
            )}
          </div>

          <ul id="completed-tasks" hidden={!showCompleted} className="mt-2 space-y-2">
            {completedTasks.map((task) => (
              <TaskItem
                key={task.id}
                id={task.id}
                description={task.description}
                completed
                onToggleComplete={() => handleToggle(task.id)}
                onDelete={() => offerUndo(deleteTask(task.id), t('deleted'))}
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
