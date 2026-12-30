"use client";

import { useRef, useState } from "react";
import { Button } from "@switch-to-eu/ui/components/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@switch-to-eu/ui/components/alert-dialog";

interface ConfirmButtonProps extends Omit<React.ComponentProps<typeof Button>, "onClick"> {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Returns false when the action failed. The dialog then stays open with `error`. */
  onConfirm: () => Promise<boolean>;
  error?: string | null;
  /** Set to false to run the action without a question */
  needsConfirm?: boolean;
}

export function ConfirmButton({
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  error,
  needsConfirm = true,
  ...props
}: ConfirmButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const handleConfirm = async () => {
    setIsPending(true);
    if (await onConfirm()) setIsOpen(false);
    setIsPending(false);
  };

  return (
    <>
      <Button
        ref={buttonRef}
        type="button"
        {...props}
        onClick={() => (needsConfirm ? setIsOpen(true) : void onConfirm())}
      />
      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        <AlertDialogContent
          className="rounded-3xl"
          onCloseAutoFocus={(event) => {
            // The dialog has no trigger of its own, so it does not know where the focus was
            event.preventDefault();
            buttonRef.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle className="font-heading text-2xl uppercase text-tool-primary">
              {title}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">{description}</AlertDialogDescription>
          </AlertDialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
            <Button variant="destructive" disabled={isPending} onClick={() => void handleConfirm()}>
              {confirmLabel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
