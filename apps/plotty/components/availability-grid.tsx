"use client";

import { useState, useEffect, useId, useRef } from "react";
import { Pencil } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import { Label } from "@switch-to-eu/ui/components/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@switch-to-eu/ui/components/dialog";
import { LoadingButton } from "@switch-to-eu/ui/components/loading-button";
import { cn } from "@switch-to-eu/ui/lib/utils";
import { SectionCard } from "@switch-to-eu/blocks/components/section-card";

import { AnswerMark } from "@components/answer-mark";
import { SlotHeading } from "@components/slot-heading";
import type { Availability, DecryptedPoll } from "@/lib/interfaces";
import { formatLongDate } from "@/lib/dates";
import {
  countYes,
  getAnswer,
  getBestSlots,
  getPollSlots,
  isTimedPoll,
  type PollSlot,
} from "@/lib/slots";
import { formatTimeSlotRange } from "@/lib/time-utils";

interface AvailabilityGridProps {
  poll: DecryptedPoll;
  currentParticipantId: string | null;
  isSaving: boolean;
  /** Must reject when the vote is not saved, so the choices stay marked as unsaved */
  // eslint-disable-next-line no-unused-vars
  onSave: (name: string, availability: Availability) => Promise<void>;
}

const cell = "border-t border-black/10 text-center";
// Opaque, because the other columns scroll under it
const nameCell =
  "sticky left-0 z-10 w-32 min-w-32 max-w-32 border-t border-r border-black/10 pr-2 pl-6 text-left font-medium sm:w-52 sm:min-w-52 sm:max-w-52";
const bestColumn = "bg-tool-surface/20";
const ownRow = "bg-[color-mix(in_oklab,var(--tool-primary)_7%,white)]";

export function AvailabilityGrid({
  poll,
  currentParticipantId,
  onSave,
  isSaving,
}: AvailabilityGridProps) {
  const t = useTranslations("AvailabilityGrid");
  const chromeT = useTranslations("chrome");
  const locale = useLocale();
  const nameErrorId = useId();

  // Changes that are not saved yet
  const [selections, setSelections] = useState<Availability>({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [currentUserName, setCurrentUserName] = useState("");

  const [showNameDialog, setShowNameDialog] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);

  // A ref and not a dependency of the effect: after a save the effect must wait
  // for the live update, or it would briefly show the old vote again.
  const isDirty = useRef(false);
  const markDirty = (dirty: boolean) => {
    isDirty.current = dirty;
    setHasUnsavedChanges(dirty);
  };

  useEffect(() => {
    const participant = poll.participants.find(
      (p) => p.id === currentParticipantId,
    );
    if (participant && !isDirty.current) {
      setSelections(participant.availability);
      setCurrentUserName(participant.name);
    }
  }, [currentParticipantId, poll.participants]);

  const slots = getPollSlots(poll);
  const isTimed = isTimedPoll(poll);
  const bestSlots = new Set(getBestSlots(poll).slots.map((slot) => slot.id));
  const others = poll.participants.filter((p) => p.id !== currentParticipantId);
  const yesCount = slots.filter(
    (slot) => getAnswer(selections, slot.id) === "yes",
  ).length;

  const timeOf = (slot: PollSlot) =>
    slot.startTime &&
    formatTimeSlotRange(slot.startTime, poll.fixedDuration ?? 1);
  const labelOf = (slot: PollSlot) =>
    [formatLongDate(slot.date, locale), timeOf(slot)].filter(Boolean).join(", ");

  const toggle = (slotId: string) => {
    if (isSaving) return;
    setSelections((current) => ({
      ...current,
      [slotId]: getAnswer(current, slotId) !== "yes",
    }));
    markDirty(true);
  };

  const save = async (name: string) => {
    // Store a no for every option that was not chosen. A missing answer means
    // that the option was added after this person voted.
    const availability: Availability = Object.fromEntries(
      slots.map((slot) => [slot.id, getAnswer(selections, slot.id) === "yes"]),
    );
    await onSave(name, availability);
    setSelections(availability);
    setCurrentUserName(name);
    markDirty(false);
  };

  const openNameDialog = () => {
    setNameInput(currentUserName);
    setNameError(null);
    setShowNameDialog(true);
  };

  const handleSave = async () => {
    if (!currentUserName) {
      openNameDialog();
      return;
    }
    try {
      await save(currentUserName);
    } catch {
      // useVote shows the error, and the changes stay marked as unsaved
    }
  };

  const handleNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = nameInput.trim();
    if (!name) {
      setNameError(t("nameDialog.required"));
      return;
    }

    const isTaken = others.some(
      (p) => p.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (isTaken) {
      setNameError(t("nameDialog.taken", { name }));
      return;
    }

    try {
      await save(name);
      setShowNameDialog(false);
    } catch {
      setNameError(t("nameDialog.notSaved"));
    }
  };

  const handleClear = () => {
    setSelections({});
    // Someone who has not voted yet is back at the start
    markDirty(poll.participants.some((p) => p.id === currentParticipantId));
  };

  return (
    <SectionCard>
      <div className="px-6 py-5">
        <h2 className="font-heading text-2xl text-balance text-tool-primary uppercase">
          {isTimed ? t("titleTimes") : t("titleDates")}
        </h2>
        <p className="mt-1 text-sm">{t("hint")}</p>
      </div>

      {/* relative: the hidden texts in the cells are absolute and must scroll along */}
      <div className="relative overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">{t("caption")}</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className={cn(nameCell, "bg-card py-3 align-bottom font-normal")}
              >
                {t("responses", { count: poll.participants.length })}
              </th>
              {slots.map((slot) => (
                <th
                  key={slot.id}
                  scope="col"
                  className={cn(
                    cell,
                    "min-w-19 px-1 py-3 align-bottom",
                    bestSlots.has(slot.id) && bestColumn,
                  )}
                >
                  <SlotHeading
                    date={slot.date}
                    time={timeOf(slot)}
                    count={countYes(poll.participants, slot.id)}
                    isBest={bestSlots.has(slot.id)}
                    countLabel={t("yesCount", {
                      count: countYes(poll.participants, slot.id),
                    })}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className={ownRow}>
              <th scope="row" className={cn(nameCell, ownRow)}>
                {currentUserName ? (
                  <button
                    type="button"
                    onClick={openNameDialog}
                    className="focus-ring flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md text-left hover:underline"
                  >
                    <span className="min-w-0 truncate">{currentUserName}</span>
                    <span className="sr-only">{t("nameDialog.titleEdit")}</span>
                    <Pencil
                      aria-hidden="true"
                      className="size-4 shrink-0 text-tool-primary"
                    />
                  </button>
                ) : (
                  t("you")
                )}
              </th>
              {slots.map((slot) => {
                const answer = getAnswer(selections, slot.id);
                return (
                  <td
                    key={slot.id}
                    className={cn(
                      cell,
                      "h-16 p-1",
                      bestSlots.has(slot.id) && bestColumn,
                    )}
                  >
                    <button
                      type="button"
                      aria-pressed={answer === "yes"}
                      aria-label={
                        answer === "unanswered"
                          ? t("notAnswered", { option: labelOf(slot) })
                          : labelOf(slot)
                      }
                      onClick={() => toggle(slot.id)}
                      className="focus-ring flex size-full min-h-14 cursor-pointer items-center justify-center rounded-2xl hover:bg-tool-primary/10"
                    >
                      <AnswerMark
                        answer={answer}
                        className={cn(
                          "size-9",
                          answer === "no" && "border border-input bg-white",
                        )}
                      />
                    </button>
                  </td>
                );
              })}
            </tr>

            {others.map((participant) => (
              <tr key={participant.id}>
                <th scope="row" className={cn(nameCell, "bg-card py-2")}>
                  <span
                    className="line-clamp-2 break-words"
                    title={participant.name}
                  >
                    {participant.name}
                  </span>
                </th>
                {slots.map((slot) => {
                  const answer = getAnswer(participant.availability, slot.id);
                  return (
                    <td
                      key={slot.id}
                      className={cn(
                        cell,
                        "h-13",
                        bestSlots.has(slot.id) && bestColumn,
                      )}
                    >
                      <AnswerMark answer={answer} className="mx-auto" />
                      <span className="sr-only">{t(`answers.${answer}`)}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div
        className={cn(
          "flex flex-wrap items-center justify-end gap-x-2 gap-y-2 border-t border-black/10 bg-card px-4 py-3 sm:gap-x-4 sm:px-6",
          // In a long poll, Save stays in view once there is something to save
          hasUnsavedChanges && "sticky bottom-0 z-20",
        )}
      >
        <p role="status" className="mr-auto text-sm font-medium text-warning">
          {hasUnsavedChanges && t("unsavedChanges")}
        </p>
        {yesCount > 0 && (
          <Button variant="ghost" onClick={handleClear} disabled={isSaving}>
            {t("clear")}
          </Button>
        )}
        <LoadingButton onClick={handleSave} loading={isSaving} className="sm:px-8">
          {t("save")}
        </LoadingButton>
      </div>

      <Dialog open={showNameDialog} onOpenChange={setShowNameDialog}>
        <DialogContent
          closeLabel={chromeT("close")}
          className="rounded-3xl bg-card sm:max-w-md"
        >
          <form onSubmit={handleNameSubmit} noValidate className="grid gap-5">
            <DialogHeader className="text-left">
              <DialogTitle className="pr-8 font-heading text-2xl text-tool-primary uppercase">
                {currentUserName
                  ? t("nameDialog.titleEdit")
                  : t("nameDialog.titleNew")}
              </DialogTitle>
              <DialogDescription>
                {t("nameDialog.description", {
                  count: yesCount,
                  total: slots.length,
                })}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="participant-name">
                {t("nameDialog.nameLabel")}
              </Label>
              <Input
                id="participant-name"
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setNameError(null);
                }}
                maxLength={100}
                autoComplete="given-name"
                aria-invalid={nameError !== null}
                aria-describedby={nameErrorId}
                autoFocus
              />
              <p
                id={nameErrorId}
                role="alert"
                className="text-sm text-destructive empty:hidden"
              >
                {nameError}
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowNameDialog(false)}
              >
                {t("nameDialog.cancel")}
              </Button>
              <LoadingButton type="submit" loading={isSaving}>
                {t("save")}
              </LoadingButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}
