import { cn } from "@switch-to-eu/ui/lib/utils";

export function PageLayout({
  as: Tag = "main",
  className,
  paddingTopMobile,
  paddingBottomMobile,
  ...props
}: React.HTMLAttributes<HTMLElement> & {
  /** Use "div" in an app whose layout already renders the <main> (Plotty, Listy) */
  as?: "main" | "div";
  /** Add top padding on mobile */
  paddingTopMobile?: boolean;
  /** Add bottom padding on mobile */
  paddingBottomMobile?: boolean;
}) {
  return (
    <Tag
      className={cn(
        "flex flex-col gap-(--space-section) overflow-x-clip",
        paddingTopMobile ? "pt-6 sm:pt-8 md:pt-12" : "md:pt-12",
        paddingBottomMobile ? "pb-6 sm:pb-8 md:pb-12" : "md:pb-12",
        className
      )}
      {...props}
    />
  );
}
