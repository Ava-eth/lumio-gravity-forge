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
            <DropdownMenuItem onClick={handleFullSync} disabled={isSyncing || isActuallyRunning}>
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
          {latestSync.status === 'failed' && (
            <>
              <AlertCircle className="h-3 w-3" />
              Failed
            </>
          )}
        </Badge>
      )}
    </div>
  );
}
