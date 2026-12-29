"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@switch-to-eu/ui/components/button";
import { LoadingButton } from "@switch-to-eu/ui/components/loading-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@switch-to-eu/ui/components/dialog";

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  /** Throw to keep the dialog open and show `errorText` */
  onConfirm: () => Promise<void> | void;
  // eslint-disable-next-line no-unused-vars
  errorText?: (error: unknown) => string;
  onClose: () => void;
}

/** Render it only while it is open. */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  onConfirm,
  errorText,
  onClose,
}: ConfirmDialogProps) {
  const t = useTranslations("ListPage");
  const chromeT = useTranslations("chrome");
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setIsRunning(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (caught) {
      setError(errorText?.(caught) ?? null);
      setIsRunning(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={chromeT("close")} className="rounded-3xl bg-card">
        <DialogHeader className="text-left">
          <DialogTitle className="pr-8 font-heading text-2xl uppercase text-tool-primary wrap-anywhere">{title}</DialogTitle>
          <DialogDescription className="wrap-anywhere">{description}</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <LoadingButton variant="destructive" loading={isRunning} onClick={handleConfirm}>
            {confirmLabel}
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
