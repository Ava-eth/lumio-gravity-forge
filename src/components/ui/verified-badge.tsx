import React from "react";
import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface VerifiedBadgeProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  showText?: boolean;
}

export default function VerifiedBadge({ 
  size = "md", 
  className,
  showText = false 
}: VerifiedBadgeProps) {
  const sizeClasses = {
    sm: "w-3 h-3",
    md: "w-4 h-4",
    lg: "w-5 h-5"
  };

  const textSizeClasses = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base"
  };

  if (showText) {
    return (
      <div className={cn("inline-flex items-center gap-1", className)}>
        <CheckCircle2 
          className={cn(
            sizeClasses[size],
            "text-blue-500 fill-blue-500/20"
          )} 
        />
        <span className={cn(
          textSizeClasses[size],
          "font-medium text-blue-500"
        )}>
          Verified
        </span>
      </div>
    );
  }

  return (
    <div className={cn("inline-flex items-center", className)} title="Verified Creator">
      <CheckCircle2 
        className={cn(
          sizeClasses[size],
          "text-blue-500 fill-blue-500/20"
        )} 
      />
    </div>
  );
}