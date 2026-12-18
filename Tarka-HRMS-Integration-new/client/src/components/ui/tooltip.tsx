"use client";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/lib/utils";
function TooltipProvider({ delayDuration = 250, children, ...props }: React.PropsWithChildren<React.ComponentProps<typeof TooltipPrimitive.Provider>>) { return <TooltipPrimitive.Provider delayDuration={delayDuration} {...props}>{children}</TooltipPrimitive.Provider>; }
function Tooltip(props) { return <TooltipPrimitive.Root {...props} />; }
function TooltipTrigger(props) { return <TooltipPrimitive.Trigger {...props} />; }
function TooltipContent({ className = "", sideOffset = 6, ...props }: React.ComponentProps<typeof TooltipPrimitive.Content>) { return <TooltipPrimitive.Portal><TooltipPrimitive.Content sideOffset={sideOffset} className={cn("ui-tooltip", className)} {...props} /></TooltipPrimitive.Portal>; }
export { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent };
