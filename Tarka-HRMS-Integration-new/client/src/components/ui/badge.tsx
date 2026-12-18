import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
const badgeVariants = cva("ui-badge", { variants: { variant: { default: "ui-badge-default", active: "ui-badge-active", complete: "ui-badge-complete", subtle: "ui-badge-subtle", secondary: "ui-badge-secondary", destructive: "ui-badge-destructive", outline: "ui-badge-outline" } }, defaultVariants: { variant: "default" } });
function Badge({ className = "", variant = "default", ...props }: React.ComponentProps<"span"> & { variant?: "default" | "active" | "complete" | "subtle" | "secondary" | "destructive" | "outline" }) { return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />; }
export { Badge, badgeVariants };
