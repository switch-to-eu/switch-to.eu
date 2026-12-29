"use client";

import { useState, useMemo, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ListX, Pencil, Settings, Share2, Trash2, TriangleAlert, WifiOff } from "lucide-react";

import { Link, useRouter } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";
import { Skeleton } from "@switch-to-eu/ui/components/skeleton";

import {
  useList,
  getErrorCode,
  ClaimTakenError,
  EditConflictError,
  type DecryptedItem,
  type DecryptedList,
  type ListProblem,
} from "@hooks/use-list";
import { ListItem, getCheckboxId, type ItemActions } from "@components/list-item";
import { AddItemForm } from "@components/add-item-form";
import { CategorySections } from "@components/category-sections";
import { AdminSettings } from "@components/admin-settings";
import { SharePanel } from "@components/share-panel";
import { ConfirmDialog } from "@components/confirm-dialog";
import { NameDialog } from "@components/name-dialog";
import {
  SHOPPING_CATEGORIES,
  getListSettings,
  getListType,
  resolveCategories,
  type ShoppingCategory,
} from "@/lib/categories";
import { formatExpiry } from "@/lib/format-expiry";
import type { SettingsUpdater } from "@/lib/list-state";

type Panel = "share" | "settings" | null;
type ErrorKey = "add" | "update" | "remove" | "claim" | "delete" | "settings";

/** Long enough to notice a wrong tap */
const UNDO_DURATION_MS = 10_000;

interface ListViewProps {
  listId: string;
  isAdmin: boolean;
}

export function ListView({ listId, isAdmin }: ListViewProps) {
  const state = useList({ listId, isAdmin });
  const [isDeleted, setIsDeleted] = useState(false);

  // The admin deleted it here and is on the way to the home page
  if (isDeleted) return null;
  if (state.problem) return <ProblemCard problem={state.problem} onRetry={state.retry} />;
  if (state.isLoading || !state.list) return <ListSkeleton />;

  return (
    <ListContent
      state={state}
      list={state.list}
      isAdmin={isAdmin}
      onDeleted={() => setIsDeleted(true)}
    />
  );
}

function ListContent({
  state,
  list,
  isAdmin,
  onDeleted,
}: {
  state: ReturnType<typeof useList>;
  list: DecryptedList;
  isAdmin: boolean;
  onDeleted: () => void;
}) {
  const t = useTranslations("ListPage");
  const locale = useLocale();
  const router = useRouter();
  const { canAdmin } = state;

  // A new list opens with its links, because the address bar holds the owner link
  const [panel, setPanel] = useState<Panel>(
    canAdmin && list.items.length === 0 ? "share" : null,
  );
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [claimToRemove, setClaimToRemove] = useState<DecryptedItem | null>(null);
  const claimNameKey = `list-${list.id}-claim-name`;
  const [claimName, setClaimName] = useState(() => localStorage.getItem(claimNameKey) ?? "");
  /** The name dialog: "change" or the item to claim after the name is known */
  const [nameDialog, setNameDialog] = useState<"change" | DecryptedItem | null>(null);
  const [chosenCategory, setChosenCategory] = useState<string | null>(null);
  const addInputRef = useRef<HTMLInputElement>(null);

  const settings = getListSettings(list.preset, list.settings);
  const listType = getListType(settings);
  const categoryLabels = useMemo(
    () =>
      Object.fromEntries(
        SHOPPING_CATEGORIES.map((id) => [id, t(`categories.${id}`)]),
      ) as Record<ShoppingCategory, string>,
    [t],
  );
  const categories = settings.enableCategories
    ? resolveCategories(settings, categoryLabels)
    : [];
  const addCategory =
    categories.find((c) => c.id === chosenCategory)?.id ?? categories.at(-1)?.id;

  const completedItems = list.items.filter((item) => item.completed);
  const completedCount = completedItems.length;
  const totalCount = list.items.length;

  // --- Errors ---

  const getErrorText = (error: unknown, key: ErrorKey): string => {
    if (error instanceof ClaimTakenError) return t("claimTaken", { name: error.claimedBy });
    if (error instanceof EditConflictError) return t("errors.conflict");
    if (getErrorCode(error) === "TOO_MANY_REQUESTS") return t("errors.tooMany");
    return t(`errors.${key}`);
  };

  /** Resolves to true when the change is saved. Otherwise it shows the reason. */
  const report = async (change: Promise<unknown>, key: ErrorKey): Promise<boolean> => {
    try {
      await change;
      return true;
    } catch (error) {
      toast.error(getErrorText(error, key));
      return false;
    }
  };

  // --- Items ---

  const showUndo = (message: string, items: DecryptedItem[]) => {
    toast(message, {
      duration: UNDO_DURATION_MS,
      action: {
        label: t("undo"),
        onClick: () => {
          state.restoreItems(items).catch(() => toast.error(t("restoreError")));
        },
      },
    });
  };

  const handleRemove = (item: DecryptedItem) => {
    const index = list.items.findIndex((i) => i.id === item.id);
    const neighbour = list.items[index + 1] ?? list.items[index - 1];
    void report(state.removeItem(item.id), "remove");
    showUndo(t("itemRemoved", { item: item.text }), [item]);
    // The row with the focus is gone. The menu closes first, so wait for that.
    setTimeout(() => {
      if (neighbour) document.getElementById(getCheckboxId(neighbour.id))?.focus();
    }, 0);
  };

  const handleClearCompleted = () => {
    void report(state.clearCompleted(completedItems.map((item) => item.id)), "remove");
    showUndo(t("itemsCleared", { count: completedCount }), completedItems);
  };

  const claim = (item: DecryptedItem, name: string) =>
    void report(state.claimItem(item.id, name), "claim");

  const handleNameSubmit = (name: string) => {
    setClaimName(name);
    localStorage.setItem(claimNameKey, name);
    if (nameDialog && nameDialog !== "change") claim(nameDialog, name);
    setNameDialog(null);
  };

  const actions: ItemActions = {
    onToggle: (item) => void report(state.toggleItem(item.id, !item.completed), "update"),
    onEdit: (item, previousText, text) =>
      report(state.editItemText(item.id, previousText, text), "update"),
    onRemove: handleRemove,
    onClaim: (item) => (claimName ? claim(item, claimName) : setNameDialog(item)),
    onUnclaim: (item) => void report(state.unclaimItem(item.id, item.claimedBy ?? ""), "claim"),
    onRemoveClaimOfOther: setClaimToRemove,
    onMove: (item, category) =>
      void report(state.moveItemToCategory(item.id, category), "update"),
  };

  const handleAddTo = (categoryId: string) => {
    setChosenCategory(categoryId);
    addInputRef.current?.focus();
  };

  // --- Admin ---

  const handleSettingsUpdate = (update: SettingsUpdater) =>
    void report(state.updateSettings(update), "settings");

  const handleDelete = async () => {
    await state.deleteList();
    toast.success(t("deleteSuccess"));
    onDeleted();
    router.push("/");
  };

  const addForm = (
    <AddItemForm
      inputRef={addInputRef}
      onAdd={(text) => report(state.addItem(text, addCategory), "add")}
      category={
        addCategory
          ? { options: categories, value: addCategory, onChange: setChosenCategory }
          : undefined
      }
    />
  );
  const emptyHint = totalCount === 0 && (
    <p className="px-4 pt-4 pb-1 text-sm text-muted-foreground">{t(`empty.${listType}`)}</p>
  );
  const itemClaimName = settings.enableClaims ? claimName : undefined;

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-3 py-6 sm:px-6 sm:py-10">
      {state.isOffline && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-2 text-sm text-warning"
        >
          <WifiOff aria-hidden="true" className="size-4 shrink-0" />
          <span className="flex-1">{t("offline")}</span>
          <Button variant="ghost" size="sm" onClick={state.retry} className="max-md:h-11">
            {t("retry")}
          </Button>
        </div>
      )}
      {isAdmin && !canAdmin && (
        <p className="rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
          {t("invalidAdmin")}
        </p>
      )}

      <div>
        <h1 className="font-heading text-4xl leading-tight uppercase text-tool-primary wrap-anywhere sm:text-5xl">
          {list.title}
        </h1>
        {list.description && (
          <p className="mt-1 whitespace-pre-line text-foreground wrap-anywhere">
            {list.description}
          </p>
        )}
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span>{t(`presets.${listType}`)}</span>
          {totalCount > 0 && (
            <span className="tabular-nums">
              {t("progress", { completed: completedCount, total: totalCount })}
            </span>
          )}
          <span>{t("expires", { date: formatExpiry(list.expiresAt, locale) })}</span>
        </p>
        {totalCount > 0 && (
          <div
            aria-hidden="true"
            className="mt-3 h-2 overflow-clip rounded-full bg-tool-surface/60"
          >
            <div
              className="h-full rounded-full bg-tool-primary transition-[width]"
              style={{ width: `${(completedCount / totalCount) * 100}%` }}
            />
          </div>
        )}
      </div>

      {canAdmin && (
        <div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              aria-expanded={panel === "share"}
              aria-controls="list-panel"
              onClick={() => setPanel(panel === "share" ? null : "share")}
              className="aria-expanded:border-tool-primary aria-expanded:bg-tool-surface/50"
            >
              <Share2 aria-hidden="true" />
              {t("shareButton")}
            </Button>
            <Button
              variant="outline"
              aria-expanded={panel === "settings"}
              aria-controls="list-panel"
              onClick={() => setPanel(panel === "settings" ? null : "settings")}
              className="aria-expanded:border-tool-primary aria-expanded:bg-tool-surface/50"
            >
              <Settings aria-hidden="true" />
              {t("settings.title")}
            </Button>
            <Button
              variant="outline"
              onClick={() => setIsDeleteOpen(true)}
              className="text-destructive"
            >
              <Trash2 aria-hidden="true" />
              {t("deleteList")}
            </Button>
          </div>
          <div
            id="list-panel"
            hidden={!panel}
            className="mt-3 rounded-3xl border border-black/10 bg-card"
          >
            {panel === "share" && (
              <SharePanel encryptionKey={state.encryptionKey} adminToken={state.adminToken} />
            )}
            {panel === "settings" && (
              <AdminSettings
                settings={settings}
                items={list.items}
                categoryLabels={categoryLabels}
                onUpdate={handleSettingsUpdate}
              />
            )}
          </div>
        </div>
      )}

      {settings.enableClaims && claimName && (
        <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <span className="min-w-0 wrap-anywhere">{t("claimingAs", { name: claimName })}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setNameDialog("change")}
            className="text-tool-primary max-md:h-11"
          >
            <Pencil aria-hidden="true" />
            {t("changeName")}
          </Button>
        </div>
      )}

      {settings.enableCategories ? (
        <>
          <div className="rounded-3xl border border-black/10 bg-card">
            {emptyHint}
            {addForm}
          </div>
          <CategorySections
            items={list.items}
            categories={categories}
            actions={actions}
            claimName={itemClaimName}
            onAddTo={handleAddTo}
          />
        </>
      ) : (
        <div className="overflow-clip rounded-3xl border border-black/10 bg-card">
          {totalCount > 0 && (
            <ul className="divide-y divide-black/10 border-b border-black/10">
              {list.items.map((item) => (
                <li key={item.id}>
                  <ListItem item={item} actions={actions} claimName={itemClaimName} />
                </li>
              ))}
            </ul>
          )}
          {emptyHint}
          {addForm}
        </div>
      )}

      {completedCount > 0 && (
        <Button variant="outline" onClick={handleClearCompleted}>
          <ListX aria-hidden="true" />
          {t("clearCompleted", { count: completedCount })}
        </Button>
      )}

      {isDeleteOpen && (
        <ConfirmDialog
          title={t("deleteConfirmTitle")}
          description={t("deleteConfirmDescription")}
          confirmLabel={t("confirmDelete")}
          onConfirm={handleDelete}
          errorText={(error) => getErrorText(error, "delete")}
          onClose={() => setIsDeleteOpen(false)}
        />
      )}
      {claimToRemove?.claimedBy && (
        <ConfirmDialog
          title={t("removeClaimTitle", { name: claimToRemove.claimedBy })}
          description={t("removeClaimDescription", {
            name: claimToRemove.claimedBy,
            item: claimToRemove.text,
          })}
          confirmLabel={t("removeClaimConfirm")}
          onConfirm={() => actions.onUnclaim(claimToRemove)}
          onClose={() => setClaimToRemove(null)}
        />
      )}
      {nameDialog && (
        <NameDialog
          currentName={claimName}
          description={
            nameDialog === "change" ? t("nameDialogChange") : t("nameDialogDescription")
          }
          onSubmit={handleNameSubmit}
          onClose={() => setNameDialog(null)}
        />
      )}
    </div>
  );
}

function ListSkeleton() {
  const t = useTranslations("ListPage");
  return (
    <div role="status" className="mx-auto max-w-2xl px-3 py-6 sm:px-6 sm:py-10">
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-12 w-2/3 rounded-2xl" />
      <Skeleton className="mt-3 h-5 w-1/2 rounded-full" />
      <Skeleton className="mt-8 h-56 rounded-3xl" />
    </div>
  );
}

function ProblemCard({ problem, onRetry }: { problem: ListProblem; onRetry: () => void }) {
  const t = useTranslations("ListPage");
  return (
    <div className="mx-auto max-w-lg px-3 py-12 sm:px-6">
      <div className="rounded-3xl border border-black/10 bg-card p-6 text-center sm:p-8">
        <TriangleAlert aria-hidden="true" className="mx-auto mb-4 size-10 text-warning" />
        <h1 className="font-heading text-3xl uppercase text-tool-primary text-balance">
          {t(`problems.${problem}.title`)}
        </h1>
        <p className="mt-2 text-muted-foreground text-pretty">
          {t(`problems.${problem}.description`)}
        </p>
        {problem === "network" ? (
          <Button onClick={onRetry} className="mt-6">
            {t("retry")}
          </Button>
        ) : (
          <Button asChild className="mt-6">
            <Link href="/create">{t("createNew")}</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
