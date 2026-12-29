import { cn } from "@switch-to-eu/ui/lib/utils";

export interface SectionHeadingProps {
  children: React.ReactNode;
  /** Text color class, defaults to "text-brand-green" */
  color?: string;
  /** Extra classes (text-center, custom margin override, etc.) */
  className?: string;
  /** Id for in-page links and aria-labelledby */
  id?: string;
  /** HTML heading level, defaults to "h2" */
  as?: "h1" | "h2" | "h3";
}

export function SectionHeading({
  children,
  color = "text-brand-green",
  className,
  id,
  as: Tag = "h2",
}: SectionHeadingProps) {
  return (
    <Tag
      id={id}
      className={cn(
        "font-heading text-3xl sm:text-4xl text-balance mb-4 sm:mb-6 px-3 md:px-0",
        color,
        className
      )}
    >
      {children}
    </Tag>
  );
}
