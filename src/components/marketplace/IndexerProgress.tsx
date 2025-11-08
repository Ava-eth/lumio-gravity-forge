import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Activity, Database, Calendar, CheckCircle2 } from 'lucide-react';
import { usePublicClient } from 'wagmi';

interface IndexerStats {
  totalContracts: number;
  erc721Count: number;
  erc1155Count: number;
  latestBlock: number | null;
  lastSyncedAt: string | null;
}

export function IndexerProgress() {
  const publicClient = usePublicClient();

  // Fetch current blockchain height
  const { data: currentBlockNumber } = useQuery({
    queryKey: ['current-block'],
    queryFn: async () => {
      if (!publicClient) return null;
      const blockNum = await publicClient.getBlockNumber();
      return Number(blockNum);
    },
    refetchInterval: 10000, // every 10s
    enabled: !!publicClient,
  });

  // Fetch indexer stats from public_contracts
  const { data: stats, isLoading } = useQuery({
    queryKey: ['indexer-stats'],
    queryFn: async (): Promise<IndexerStats> => {
      // Count total contracts
      const { count: totalContracts } = await supabase
        .from('public_contracts')
        .select('*', { count: 'exact', head: true });

      // Count by type
      const { count: erc721Count } = await supabase
        .from('public_contracts')
        .select('*', { count: 'exact', head: true })
        .eq('contract_type', 'ERC721');

      const { count: erc1155Count } = await supabase
        .from('public_contracts')
        .select('*', { count: 'exact', head: true })
        .eq('contract_type', 'ERC1155');

      // Get latest indexed block
      const { data: latestBlockData } = await supabase
        .from('public_contracts')
        .select('first_seen_block, last_synced_at')
        .order('first_seen_block', { ascending: false })
        .limit(1);

      return {
        totalContracts: totalContracts || 0,
        erc721Count: erc721Count || 0,
        erc1155Count: erc1155Count || 0,
        latestBlock: latestBlockData?.[0]?.first_seen_block || null,
        lastSyncedAt: latestBlockData?.[0]?.last_synced_at || null,
      };
    },
    refetchInterval: 5000, // every 5s
  });

  const blocksScanned = stats?.latestBlock || 0;
  const currentBlock = currentBlockNumber || 0;
  const blocksBehind = currentBlock > blocksScanned ? currentBlock - blocksScanned : 0;
  const progressPercent = currentBlock > 0 ? (blocksScanned / currentBlock) * 100 : 0;

  return (
    <Card className="border-purple-500/20 bg-purple-500/5">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-purple-500" />
              Chain Indexer Progress
            </CardTitle>
            <CardDescription className="mt-1">
              Scanning Gravity chain for ERC721/ERC1155 contracts
            </CardDescription>
          </div>
          {!isLoading && stats && (
            <Badge variant="outline" className="text-green-600 border-green-600">
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Active
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Blocks Scanned</span>
                <span className="font-mono font-semibold">
                  {blocksScanned.toLocaleString()} / {currentBlock.toLocaleString()}
                </span>
              </div>
              <div className="relative h-2 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-purple-500 to-blue-500 transition-all duration-500"
                  style={{ width: `${Math.min(progressPercent, 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{progressPercent.toFixed(1)}% complete</span>
                {blocksBehind > 0 && (
                  <span className="text-yellow-600 dark:text-yellow-400">
                    {blocksBehind.toLocaleString()} blocks behind
                  </span>
                )}
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t">
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Database className="w-3 h-3" />
                  Total Contracts
                </div>
                <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                  {stats?.totalContracts || 0}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-muted-foreground">ERC721</div>
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {stats?.erc721Count || 0}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-muted-foreground">ERC1155</div>
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                  {stats?.erc1155Count || 0}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="w-3 h-3" />
                  Last Sync
                </div>
                <div className="text-sm font-medium">
                  {stats?.lastSyncedAt
                    ? new Date(stats.lastSyncedAt).toLocaleTimeString()
                    : 'Never'}
                </div>
              </div>
            </div>

            {/* Info */}
            <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
              <p className="text-xs text-blue-600 dark:text-blue-400">
                💡 The indexer scans blockchain transactions to discover all ERC721/ERC1155 contracts deployed on Gravity chain, 
                not just Lumio-created collections. This enables the Open Market to list NFTs from any project.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
