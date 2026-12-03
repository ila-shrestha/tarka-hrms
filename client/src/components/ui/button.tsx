"use client";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

type ButtonProps = React.ComponentProps<"button"> & {
  variant?: "default" | "start" | "end" | "outline" | "secondary" | "ghost" | "destructive" | "link";
  size?: "default" | "sm" | "lg" | "icon";
  asChild?: boolean;
};
const buttonVariants = cva("ui-button", { variants: { variant: { default: "ui-button-default", start: "ui-button-start", end: "ui-button-end", outline: "ui-button-outline", secondary: "ui-button-secondary", ghost: "ui-button-ghost", destructive: "ui-button-destructive", link: "ui-button-link" }, size: { default: "", sm: "ui-button-sm", lg: "ui-button-lg", icon: "ui-button-icon" } }, defaultVariants: { variant: "default", size: "default" } });
function Button({ className = "", variant = "default", size = "default", asChild = false, ...props }: ButtonProps) { const Component = asChild ? Slot : "button"; return <Component className={cn(buttonVariants({ variant, size, className }))} {...props} />; }
export { Button, buttonVariants };
export default Button;
