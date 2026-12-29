import { Plus } from "lucide-react";
import { Link } from "@switch-to-eu/i18n/navigation";
import { Button } from "@switch-to-eu/ui/components/button";
import { cn } from "@switch-to-eu/ui/lib/utils";

interface CreateLinkProps {
  children: React.ReactNode;
  className?: string;
}

/** The "create" button in the header of a tool app. */
export function CreateLink({ children, className }: CreateLinkProps) {
  return (
    <Button
      asChild
      size="sm"
      variant="outline"
      className={cn(
        "border-tool-primary text-tool-primary hover:bg-tool-primary/10",
        className
      )}
    >
      <Link href="/create">
        <Plus aria-hidden="true" />
        {children}
      </Link>
    </Button>
  );
}
