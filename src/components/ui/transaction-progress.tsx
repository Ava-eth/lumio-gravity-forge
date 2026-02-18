import { useEffect, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { Loader2, Check, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

interface TransactionProgressProps {
  /** Whether a transaction is currently pending (waiting for wallet signature) */
  isPending: boolean;
  /** Whether a transaction is currently confirming on-chain */
  isConfirming: boolean;
  /** Whether the transaction was successful */
  isSuccess: boolean;
  /** The transaction hash */
  hash?: string;
  /** Label for the action being performed */
  label?: string;
  /** Estimated confirmation time in seconds (default: 12) */
  estimatedTime?: number;
  /** Explorer base URL */
  explorerUrl?: string;
  /** Called when the success animation completes */
  onComplete?: () => void;
}

/**
 * Linear progress indicator for on-chain transaction confirmation.
 * Shows wallet → broadcasting → confirming → success stages.
 */
export function TransactionProgress({
  isPending,
  isConfirming,
  isSuccess,
  hash,
  label = "Transaction",
  estimatedTime = 12,
  explorerUrl = "https://explorer.gravity.xyz/tx/",
  onComplete,
}: TransactionProgressProps) {
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<"idle" | "wallet" | "broadcasting" | "confirming" | "success">("idle");
  const [visible, setVisible] = useState(false);

  // Determine stage
  useEffect(() => {
    if (isSuccess) {
      setStage("success");
      setProgress(100);
      const timer = setTimeout(() => {
        onComplete?.();
      }, 3000);
      return () => clearTimeout(timer);
    } else if (isConfirming) {
      setStage("confirming");
    } else if (isPending) {
      setStage("wallet");
      setProgress(10);
    } else {
      if (stage === "success") {
        // Let success state linger
        const timer = setTimeout(() => {
          setStage("idle");
          setVisible(false);
          setProgress(0);
        }, 3000);
        return () => clearTimeout(timer);
      }
      setStage("idle");
    }
  }, [isPending, isConfirming, isSuccess]);

  // Show/hide
  useEffect(() => {
    if (stage !== "idle") {
      setVisible(true);
    }
  }, [stage]);

  // Animate progress during confirming stage
  useEffect(() => {
    if (stage === "confirming") {
      setProgress(40);
      const interval = setInterval(() => {
        setProgress((prev) => {
          // Ease out: slow down as we approach 95%
          const remaining = 95 - prev;
          const increment = Math.max(remaining * 0.08, 0.3);
          return Math.min(prev + increment, 95);
        });
      }, (estimatedTime * 1000) / 60);
      return () => clearInterval(interval);
    }
  }, [stage, estimatedTime]);

  // Set progress for wallet stage
  useEffect(() => {
    if (stage === "wallet") {
      setProgress(10);
    }
  }, [stage]);

  if (!visible) return null;

  const stageConfig = {
    idle: { text: "", color: "text-muted-foreground" },
    wallet: { text: "Waiting for wallet approval...", color: "text-amber-500" },
    broadcasting: { text: "Broadcasting transaction...", color: "text-blue-500" },
    confirming: { text: "Confirming on-chain...", color: "text-blue-500" },
    success: { text: "Transaction confirmed!", color: "text-green-500" },
  };

  const { text, color } = stageConfig[stage];

  return (
    <div className="rounded-lg border bg-card p-3 space-y-2 animate-in slide-in-from-top-2 fade-in duration-300">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {stage === "success" ? (
            <Check className={cn("h-4 w-4", color)} />
          ) : (
            <Loader2 className={cn("h-4 w-4 animate-spin", color)} />
          )}
          <span className={cn("text-sm font-medium", color)}>{label}</span>
        </div>
        {hash && (
          <a
            href={`${explorerUrl}${hash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            View <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
      <Progress value={progress} className="h-1.5" />
      <p className="text-xs text-muted-foreground">{text}</p>
    </div>
  );
}
