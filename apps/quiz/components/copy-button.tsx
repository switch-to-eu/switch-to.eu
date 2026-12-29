"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";

interface CopyButtonProps {
  text: string;
  label: string;
}

export function CopyButton({ text, label }: CopyButtonProps) {
  const t = useTranslations("copy");
  const [state, setState] = useState<"idle" | "copied" | "blocked">("idle");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      setTimeout(() => setState("idle"), 2000);
    } catch {
      setState("blocked");
    }
  };

  if (state === "blocked") {
    return (
      <div role="alert" className="w-full space-y-2 text-left text-sm">
        <p>{t("blocked")}</p>
        <Input
          readOnly
          autoFocus
          value={text}
          aria-label={label}
          onFocus={(e) => e.target.select()}
        />
      </div>
    );
  }

  return (
    <Button type="button" variant="secondary" onClick={() => void handleCopy()}>
      {state === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">{state === "copied" ? t("copied") : label}</span>
    </Button>
  );
}
