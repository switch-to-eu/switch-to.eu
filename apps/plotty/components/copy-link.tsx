"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@switch-to-eu/ui/components/button";
import { Input } from "@switch-to-eu/ui/components/input";
import { Label } from "@switch-to-eu/ui/components/label";

interface CopyLinkProps {
  label: string;
  description: string;
  url: string;
  buttonText: string;
  variant?: "default" | "secondary";
}

export function CopyLink({
  label,
  description,
  url,
  buttonText,
  variant,
}: CopyLinkProps) {
  const t = useTranslations("AdminSection");
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus("idle"), 3000);
    return () => clearTimeout(timer);
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      // The browser can refuse the clipboard. The link is then ready to copy by hand.
      inputRef.current?.select();
      setStatus("failed");
    }
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-base font-semibold">
        {label}
      </Label>
      <p className="text-sm">{description}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id={id}
          ref={inputRef}
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
          className="text-ellipsis"
        />
        <Button variant={variant} onClick={copy} className="sm:min-w-44">
          {status === "copied" ? <Check /> : <Copy />}
          {status === "copied" ? t("copied") : buttonText}
        </Button>
      </div>
      <p role="status" className="text-sm empty:hidden">
        {status === "copied" && <span className="sr-only">{t("copied")}</span>}
        {status === "failed" && t("copyFailed")}
      </p>
    </div>
  );
}
