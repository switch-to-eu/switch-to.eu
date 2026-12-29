"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@switch-to-eu/ui/components/dialog";

interface NameDialogProps {
  currentName: string;
  description: string;
  // eslint-disable-next-line no-unused-vars
  onSubmit: (name: string) => void;
  onClose: () => void;
}

/** Asks for the name that shows next to claimed items. Render it only while it is open. */
export function NameDialog({ currentName, description, onSubmit, onClose }: NameDialogProps) {
  const t = useTranslations("ListPage");
  const chromeT = useTranslations("chrome");
  const [name, setName] = useState(currentName);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) onSubmit(name.trim());
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={chromeT("close")} className="rounded-3xl bg-card">
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader className="text-left">
            <DialogTitle className="pr-8 font-heading text-2xl uppercase text-tool-primary wrap-anywhere">{t("nameDialogTitle")}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label={t("claimPlaceholder")}
            placeholder={t("claimPlaceholder")}
            autoComplete="given-name"
            maxLength={100}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!name.trim()}>
              {t("nameDialogConfirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
