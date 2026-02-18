import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface InfoTipProps {
  children: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
  iconClassName?: string;
}

/**
 * A small "ℹ" icon that shows a tooltip on hover.
 * Use this to replace inline help text / descriptions.
 */
export function InfoTip({ children, side = "top", className, iconClassName }: InfoTipProps) {
  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center justify-center h-4 w-4 rounded-full bg-muted text-muted-foreground hover:bg-muted-foreground/20 hover:text-foreground transition-colors cursor-help shrink-0",
            iconClassName
          )}
          tabIndex={-1}
        >
          <Info className="h-3 w-3" />
        </button>
      </TooltipTrigger>
      <TooltipContent side={side} className={cn("max-w-[280px] text-xs leading-relaxed", className)}>
        {children}
      </TooltipContent>
    </Tooltip>
  );
}
