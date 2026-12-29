import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer rounded-full text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 focus-ring aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: "bg-button-primary text-white hover:bg-button-primary-hover",
        destructive: "bg-destructive text-white hover:bg-destructive/90",
        outline:
          "border bg-background shadow-xs hover:bg-black/5",
        secondary:
          "border border-black/20 bg-secondary text-secondary-foreground hover:bg-black/5",
        ghost:
          "hover:bg-black/5",
        link: "text-primary underline-offset-4 hover:underline",
        search:
          "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90",
        red: "bg-brand-orange text-white",
        cta: "bg-brand-yellow text-brand-navy font-medium shadow-xs",
      },
      size: {
        default: "h-(--control-height,2.5rem) px-5 py-2.5 has-[>svg]:px-4",
        sm: "h-8 gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-12 px-6 has-[>svg]:px-5 text-base",
        icon: "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
