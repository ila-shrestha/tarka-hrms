import { cn } from "@/lib/utils";

function TextInput({ className = "", ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" className={cn("ui-input", className)} {...props} />;
}

export { TextInput };
