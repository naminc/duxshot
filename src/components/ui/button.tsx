import { Slot } from "radix-ui";
import { cva } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ComponentProps } from "react";

const variants = cva("button", {
  variants: { variant: { primary: "button-primary", outline: "button-outline", ghost: "button-ghost", icon: "button-icon" }, size: { default: "", small: "button-small" } },
  defaultVariants: { variant: "outline", size: "default" },
});

export function Button({ className, variant, size, asChild, ...props }: ComponentProps<"button"> & {
  variant?: "primary" | "outline" | "ghost" | "icon"; size?: "default" | "small"; asChild?: boolean;
}) {
  const Component = asChild ? Slot.Root : "button";
  return <Component data-slot="button" className={twMerge(clsx(variants({ variant, size }), className))} {...props} />;
}
