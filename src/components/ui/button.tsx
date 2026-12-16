import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-hover",
        primary: "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-hover",
        destructive: "bg-danger text-white hover:opacity-90 dark:text-[#11100F]",
        outline: "border border-line bg-surface text-ink hover:border-brand-ink active:bg-subtle",
        secondary: "bg-subtle text-ink hover:bg-line",
        ghost: "text-ink-2 hover:bg-subtle hover:text-ink",
        link: "text-brand-ink underline-offset-4 hover:underline",
        // Legacy, removed with the old landing page.
        tertiary: "bg-primary text-primary-foreground hover:bg-primary-hover",
      },
      size: {
        default: "h-11 px-4 has-[>svg]:px-3.5",
        sm: "h-9 px-3 has-[>svg]:px-2.5",
        lg: "h-12 px-6 has-[>svg]:px-5",
        icon: "size-11",
        "icon-sm": "size-9",
        // Legacy, removed with the old tool pages.
        xl: "h-12 px-8",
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

  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
