"use client";

import { useId, useRef, useState, useTransition } from "react";
import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";

import { useRouter } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import { cn } from "@switch-to-eu/ui/lib/utils";

import { parsePublicHostname } from "@/lib/domain";

/** Field to scan a domain. Made for a panel in the colour of the tool. */
export function DomainForm({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const t = useTranslations("domainForm");
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<"empty" | "invalid" | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const hostname = parsePublicHostname(value);
    if (!hostname) {
      setError(value.trim() ? "invalid" : "empty");
      inputRef.current?.focus();
      return;
    }
    startTransition(() => router.push(`/domain/${hostname}`));
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label
        htmlFor={id}
        className={
          compact ? "mb-2 block text-sm font-medium text-white" : "sr-only"
        }
      >
        {t(compact ? "labelAnother" : "label")}
      </label>
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="url"
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          placeholder={t("placeholder")}
          aria-invalid={error !== null}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "flex-1 rounded-full bg-white text-foreground",
            compact ? "px-4" : "h-12 px-5 md:text-base",
          )}
        />
        <Button
          type="submit"
          size={compact ? "default" : "lg"}
          disabled={isPending}
          className="bg-brand-yellow font-semibold text-brand-green hover:bg-brand-yellow/90"
        >
          {t("submit")}
        </Button>
      </div>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-3 flex items-start gap-2 text-left text-sm font-medium text-white"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t(error)}
        </p>
      )}
    </form>
  );
}
