"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@switch-to-eu/ui/components/button";
import { copyText } from "@/lib/copy-text";

interface CopyButtonProps
  extends Omit<React.ComponentProps<typeof Button>, "onClick" | "children"> {
  text: string;
  label: string;
  copiedLabel: string;
  failedLabel: string;
  onCopied?: () => void;
}

export function CopyButton({
  text,
  label,
  copiedLabel,
  failedLabel,
  onCopied,
  ...props
}: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  const handleCopy = async () => {
    const copied = await copyText(text);
    setStatus(copied ? "copied" : "failed");
    if (copied) onCopied?.();
  };

  return (
    <>
      <Button type="button" onClick={handleCopy} {...props}>
        {status === "copied" ? <Check /> : <Copy />}
        {status === "copied" ? copiedLabel : label}
      </Button>
      <span role="status" className="sr-only">
        {status === "copied" && copiedLabel}
      </span>
      {status === "failed" && (
        <p role="alert" className="text-sm text-destructive">
          {failedLabel}
        </p>
      )}
    </>
  );
}
