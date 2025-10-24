import { Button } from "@/components/ui/button";
import { useSyncMetadata, useSyncStatus } from "@/hooks/useNFTMetadata";
import { Database, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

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
  const { syncMetadata, isSyncing } = useSyncMetadata();
  const { latestSync } = useSyncStatus(contractAddress);

  const handleSync = () => {
    syncMetadata(contractAddress);
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Button
        onClick={handleSync}
        disabled={isSyncing || latestSync?.status === 'running'}
        variant={variant}
        size={size}
        className="w-full sm:w-auto"
      >
        {(isSyncing || latestSync?.status === 'running') ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Syncing...
          </>
        ) : (
          <>
            <Database className="h-4 w-4 mr-2" />
            Sync Metadata
          </>
        )}
      </Button>
      {latestSync && (
        <Badge variant={latestSync.status === 'completed' ? 'default' : 'secondary'}>
          {latestSync.status === 'completed' && `${latestSync.tokens_synced} NFTs`}
          {latestSync.status === 'running' && 'Syncing...'}
          {latestSync.status === 'failed' && 'Failed'}
        </Badge>
      )}
    </div>
  );
}
