"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@switch-to-eu/ui/lib/utils";
import { PageLayout } from "@switch-to-eu/blocks/components/page-layout";
import { Container } from "@switch-to-eu/blocks/components/container";

interface NoteScreenProps {
  title: string;
  description?: string;
  /** Move the focus to the title. For a screen that replaces another one. */
  focusTitle?: boolean;
  children?: ReactNode;
}

/** Frame of the share and read screens: a title with the task below it. */
export function NoteScreen({
  title,
  description,
  focusTitle = false,
  children,
}: NoteScreenProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusTitle) titleRef.current?.focus();
  }, [focusTitle, title]);

  return (
    <PageLayout paddingTopMobile paddingBottomMobile>
      <Container className="max-w-2xl">
        <h1
          ref={titleRef}
          tabIndex={-1}
          className="font-heading text-3xl uppercase text-balance text-tool-primary outline-none sm:text-4xl"
        >
          {title}
        </h1>
        {description && (
          <p className="mt-3 text-muted-foreground">{description}</p>
        )}
        <div className="mt-6 space-y-6">{children}</div>
      </Container>
    </PageLayout>
  );
}

export function NoteCard({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-black/10 bg-card p-5 sm:p-8",
        className,
      )}
      {...props}
    />
  );
}

/** A consequence that the reader must know before the next step. */
export function Notice({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-brand-yellow bg-brand-yellow/15 p-4 text-sm text-foreground [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
      {icon}
      <p>{children}</p>
    </div>
  );
}
