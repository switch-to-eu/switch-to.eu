"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@switch-to-eu/ui/components/button";
import { QuestionEditor } from "@components/question-editor";
import type { EditableQuestion } from "@/lib/interfaces";
import { MAX_QUESTIONS } from "@/lib/limits";
import { createQuestionId, newQuestion } from "@/lib/questions";

interface QuestionListEditorProps {
  questions: EditableQuestion[];
  onChange: (questions: EditableQuestion[]) => void;
  showErrors: boolean;
  disabled?: boolean;
}

function SortableQuestion(
  props: Omit<React.ComponentProps<typeof QuestionEditor>, "dragHandleProps">,
) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.question.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? "opacity-50" : undefined}
    >
      <QuestionEditor {...props} dragHandleProps={{ attributes, listeners }} />
    </div>
  );
}

export function QuestionListEditor({
  questions,
  onChange,
  showErrors,
  disabled,
}: QuestionListEditorProps) {
  const t = useTranslations("create");
  const listRef = useRef<HTMLFieldSetElement>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const isFull = questions.length >= MAX_QUESTIONS;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const positionOf = (id: string | number) => questions.findIndex((q) => q.id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => t("drag.start", { number: positionOf(active.id) }),
    onDragOver: ({ over }) => (over ? t("drag.over", { number: positionOf(over.id) }) : undefined),
    onDragEnd: ({ over }) => (over ? t("drag.end", { number: positionOf(over.id) }) : undefined),
    onDragCancel: () => t("drag.cancel"),
  };

  /** After the list has changed on screen */
  const focusInQuestion = (id: string | undefined, selector: string) => {
    requestAnimationFrame(() => {
      listRef.current
        ?.querySelector<HTMLElement>(`[data-question-id="${id}"] ${selector}`)
        ?.focus();
    });
  };

  const move = (from: number, to: number) => onChange(arrayMove(questions, from, to));

  const insert = (index: number, question: EditableQuestion) => {
    onChange([...questions.slice(0, index), question, ...questions.slice(index)]);
    focusInQuestion(question.id, "[data-question-text]");
  };

  const activeQuestion = questions.find((q) => q.id === activeId);

  return (
    <fieldset ref={listRef} disabled={disabled} className="min-w-0 space-y-4">
      <DndContext
        id="quiz-questions"
        sensors={sensors}
        collisionDetection={closestCenter}
        accessibility={{
          announcements,
          screenReaderInstructions: { draggable: t("drag.instructions") },
        }}
        onDragStart={({ active }) => setActiveId(String(active.id))}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={({ active, over }) => {
          setActiveId(null);
          if (over && active.id !== over.id) {
            move(positionOf(active.id) - 1, positionOf(over.id) - 1);
          }
        }}
      >
        <SortableContext items={questions} strategy={verticalListSortingStrategy}>
          {questions.map((question, index) => (
            <SortableQuestion
              key={question.id}
              index={index}
              count={questions.length}
              question={question}
              canDuplicate={!isFull}
              showErrors={showErrors}
              onChange={(changed) =>
                onChange(questions.map((q) => (q.id === changed.id ? changed : q)))
              }
              onRemove={() => {
                onChange(questions.filter((q) => q.id !== question.id));
                focusInQuestion(
                  (questions[index + 1] ?? questions[index - 1])?.id,
                  "[data-question-text]",
                );
              }}
              onDuplicate={() => insert(index + 1, { ...question, id: createQuestionId() })}
              onMove={(to) => {
                move(index, to);
                // At the top or the bottom one of the two buttons is disabled
                const direction = to < index ? "up" : "down";
                const isAtEdge = to === 0 || to === questions.length - 1;
                const other = direction === "up" ? "down" : "up";
                focusInQuestion(question.id, `[data-move="${isAtEdge ? other : direction}"]`);
              }}
            />
          ))}
        </SortableContext>
        <DragOverlay>
          {activeQuestion && (
            <div className="rounded-3xl border border-tool-primary bg-card p-6">
              <p className="truncate font-medium">
                {activeQuestion.text ||
                  t("questionNumber", { number: positionOf(activeQuestion.id) })}
              </p>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        disabled={isFull}
        onClick={() => insert(questions.length, newQuestion())}
      >
        <Plus aria-hidden="true" />
        {isFull ? t("questionLimit", { max: MAX_QUESTIONS }) : t("addQuestion")}
      </Button>
    </fieldset>
  );
}
