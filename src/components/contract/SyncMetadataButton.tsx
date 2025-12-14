import { Button } from "@/components/ui/button";
import { useSyncMetadata, useSyncStatus } from "@/hooks/useNFTMetadata";
import { Database, Loader2, AlertCircle, RefreshCw, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ChevronDown } from "lucide-react";

interface SyncMetadataButtonProps {
  contractAddress: string;
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg";
  className?: string;
}

export function SyncMetadataButton({ 
  contractAddress, 
  variant = "outline", 
  size = "sm",
  className = ""
}: SyncMetadataButtonProps) {
  const { syncMetadata, syncMetadataFull, isSyncing } = useSyncMetadata();
  const { latestSync, isStuck, clearStuckSync } = useSyncStatus(contractAddress);
  const [showFullSyncConfirm, setShowFullSyncConfirm] = useState(false);

  // Auto-clear stuck syncs when detected
  useEffect(() => {
    if (isStuck) {
      clearStuckSync();
    }
  }, [isStuck, clearStuckSync]);

  const handleSync = () => {
    syncMetadata(contractAddress);
  };

  const handleFullSync = () => {
    setShowFullSyncConfirm(false);
    syncMetadataFull(contractAddress);
  };

  const isActuallyRunning = latestSync?.status === 'running' && !isStuck;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="flex">
        <Button
          onClick={handleSync}
          disabled={isSyncing || isActuallyRunning}
          variant={variant}
          size={size}
          className="rounded-r-none border-r-0"
        >
          {(isSyncing || isActuallyRunning) ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Syncing...
            </>
          ) : (
            <>
              <Database className="h-4 w-4 mr-2" />
              Sync New
            </>
          )}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant={variant}
              size={size}
              disabled={isSyncing || isActuallyRunning}
              className="rounded-l-none px-2"
            >
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleSync} disabled={isSyncing || isActuallyRunning}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Sync New Only
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowFullSyncConfirm(true)} disabled={isSyncing || isActuallyRunning}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Full Resync (All Tokens)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {latestSync && (
        <Badge 
          variant={
            latestSync.status === 'completed' ? 'default' : 
            latestSync.status === 'failed' ? 'destructive' : 
            'secondary'
          }
          className="flex items-center gap-1"
        >
          {latestSync.status === 'completed' && `${latestSync.tokens_synced} NFTs`}
          {latestSync.status === 'completed_with_errors' && (
            <>
              <AlertCircle className="h-3 w-3" />
              {latestSync.tokens_synced} NFTs ({latestSync.tokens_failed} failed)
            </>
          )}
          {latestSync.status === 'running' && !isStuck && 'Syncing...'}
          {latestSync.status === 'partial' && 'Syncing (in progress)...'}
          {latestSync.status === 'failed' && (
            <>
              <AlertCircle className="h-3 w-3" />
              Failed
            </>
          )}
        </Badge>
      )}
      
      {/* Full Resync Confirmation Dialog */}
      <AlertDialog open={showFullSyncConfirm} onOpenChange={setShowFullSyncConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Full Resync All NFTs?</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                This will re-sync metadata for <strong>all tokens</strong> in this collection from the blockchain, including those already synced.
              </p>
              <p className="text-blue-600 dark:text-blue-400">
                💡 For large collections, this runs in batches automatically. Please keep this page open until complete.
              </p>
              <p className="text-sm text-muted-foreground">
                Tip: Use "Sync New Only" for faster updates if you just need to add newly minted NFTs.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleFullSync}>
              Start Full Resync
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
