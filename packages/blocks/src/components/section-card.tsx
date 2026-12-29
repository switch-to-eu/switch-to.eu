"use client";

import React from "react";
import { cn } from "@switch-to-eu/ui/lib/utils";

interface SectionCardProps {
  children: React.ReactNode;
  className?: string;
}

interface SectionHeaderProps {
  children?: React.ReactNode;
  icon?: React.ReactNode;
  title: string;
  /** Heading level. Use "h1" only for the title of the page. Defaults to "h2". */
  as?: "h1" | "h2" | "h3";
  description?: string;
  className?: string;
}

interface SectionContentProps {
  children: React.ReactNode;
  className?: string;
}

interface SectionFooterProps {
  children: React.ReactNode;
  className?: string;
}

export function SectionCard({ children, className }: SectionCardProps) {
  return (
    <div className={cn(
      "overflow-clip border-y border-black/10 bg-card",
      // From sm the card has side borders and rounded corners
      "sm:rounded-3xl sm:border-x",
      className
    )}>
      {children}
    </div>
  );
}

export function SectionHeader({
  children,
  icon,
  title,
  as: Tag = "h2",
  description,
  className
}: SectionHeaderProps) {
  return (
    <div className={cn("border-b border-black/10 px-6 py-4", className)}>
      <div className="flex items-center gap-2">
        {icon && <span className="text-tool-primary">{icon}</span>}
        <Tag className="font-heading text-2xl uppercase text-tool-primary text-balance">{title}</Tag>
      </div>
      {description && (
        <p className="mt-1 text-sm text-muted-foreground">
          {description}
        </p>
      )}
      {children}
    </div>
  );
}

export function SectionContent({ children, className }: SectionContentProps) {
  return (
    <div className={cn("p-6 bg-card", className)}>
      {children}
    </div>
  );
}

export function SectionFooter({ children, className }: SectionFooterProps) {
  return (
    <div className={cn("border-t border-black/10 bg-muted px-6 py-4", className)}>
      {children}
    </div>
  );
}