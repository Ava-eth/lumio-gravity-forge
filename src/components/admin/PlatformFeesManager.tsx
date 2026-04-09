import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Loader2, TrendingUp, ShoppingCart, Coins, Package, Info } from 'lucide-react';
import { useState } from 'react';

interface PlatformFee {
  id: string;
  transaction_type: string;
  collection_address: string | null;
  token_id: number | null;
  transaction_hash: string | null;
  fee_amount: number;
  total_sale_amount: number | null;
  seller_address: string | null;
  buyer_address: string | null;
  currency: string;
  created_at: string;
}

interface FeeSummary {
  total_fees: number;
  total_from_sales: number;
  total_from_mints: number;
  total_from_deploys: number;
  transaction_count: number;
}

const getExplorerUrl = (currency: string) => {
  if (currency === 'MON') return 'https://testnet.monadexplorer.com';
  return 'https://explorer.gravity.xyz';
};

export default function PlatformFeesManager() {
  const [timeRange, setTimeRange] = useState<'all' | '7d' | '30d'>('30d');
  const [chainFilter, setChainFilter] = useState<'all' | 'gravity' | 'monad'>('all');

  // Fetch fee summary
  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['platform-fees-summary', timeRange],
    queryFn: async () => {
      const startDate = timeRange === '7d' 
        ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
        : timeRange === '30d'
        ? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
        : null;

      const { data, error } = await supabase.rpc('get_total_platform_fees', {
        start_date: startDate,
        end_date: null
      });

      if (error) throw error;
      return data?.[0] as FeeSummary;
    }
  });

  // Fetch recent fees
  const { data: recentFees = [], isLoading: feesLoading } = useQuery({
    queryKey: ['platform-fees-recent'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('platform_fees')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      return data as PlatformFee[];
    }
  });

  // Filter fees by chain
  const filteredFees = recentFees.filter(fee => {
    if (chainFilter === 'all') return true;
    if (chainFilter === 'monad') return fee.currency === 'MON';
    return fee.currency !== 'MON'; // gravity = everything that's not MON
  });

  // Calculate per-chain summaries from recent data
  const chainSummaries = recentFees.reduce(
    (acc, fee) => {
      const chain = fee.currency === 'MON' ? 'monad' : 'gravity';
      acc[chain].total += Number(fee.fee_amount);
      acc[chain].count += 1;
      return acc;
    },
    { gravity: { total: 0, count: 0 }, monad: { total: 0, count: 0 } }
  );

  const getTransactionTypeBadge = (type: string) => {
    switch (type) {
      case 'marketplace_sale':
        return <Badge variant="default" className="bg-green-500"><ShoppingCart className="w-3 h-3 mr-1" /> Sale</Badge>;
      case 'auction_sale':
        return <Badge variant="default" className="bg-blue-500"><TrendingUp className="w-3 h-3 mr-1" /> Auction</Badge>;
      case 'nft_mint':
        return <Badge variant="secondary"><Coins className="w-3 h-3 mr-1" /> Mint</Badge>;
      case 'collection_deploy':
        return <Badge variant="outline"><Package className="w-3 h-3 mr-1" /> Deploy</Badge>;
      default:
        return <Badge>{type}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      {/* Info Alert */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Fee Tracking</AlertTitle>
        <AlertDescription>
          This dashboard shows fees recorded in the database across <strong>Gravity (G)</strong> and <strong>Monad (MON)</strong>. 
          For actual on-chain contract balances, visit the <strong>Treasury</strong> section.
        </AlertDescription>
      </Alert>

      {/* Per-chain summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-500" /> Gravity Fees
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{chainSummaries.gravity.total.toFixed(4)} G</div>
            <p className="text-xs text-muted-foreground">{chainSummaries.gravity.count} transactions (recent)</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-purple-500" /> Monad Fees
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{chainSummaries.monad.total.toFixed(4)} MON</div>
            <p className="text-xs text-muted-foreground">{chainSummaries.monad.count} transactions (recent)</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Platform Fees Dashboard</CardTitle>
          <CardDescription>Track all platform fees collected from marketplace sales, mints, and deployments</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="flex flex-wrap gap-4 mb-6">
            <Tabs value={timeRange} onValueChange={(v) => setTimeRange(v as any)}>
              <TabsList>
                <TabsTrigger value="7d">Last 7 Days</TabsTrigger>
                <TabsTrigger value="30d">Last 30 Days</TabsTrigger>
                <TabsTrigger value="all">All Time</TabsTrigger>
              </TabsList>
            </Tabs>

            <Tabs value={chainFilter} onValueChange={(v) => setChainFilter(v as any)}>
              <TabsList>
                <TabsTrigger value="all">All Chains</TabsTrigger>
                <TabsTrigger value="gravity">Gravity</TabsTrigger>
                <TabsTrigger value="monad">Monad</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Summary Cards */}
          {summaryLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : summary ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Total Fees</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-primary">{Number(summary.total_fees).toFixed(2)}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">From Sales</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-500">{Number(summary.total_from_sales).toFixed(2)}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">From Mints</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-500">{Number(summary.total_from_mints).toFixed(2)}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">From Deploys</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-purple-500">{Number(summary.total_from_deploys).toFixed(2)}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Transactions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{Number(summary.transaction_count)}</div>
                </CardContent>
              </Card>
            </div>
          ) : null}

          {/* Recent Fees Table */}
          <div>
            <h3 className="text-lg font-semibold mb-4">Recent Fee Transactions</h3>
            {feesLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : filteredFees.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No fee transactions found{chainFilter !== 'all' ? ` for ${chainFilter}` : ''}
              </div>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Chain</TableHead>
                      <TableHead>Fee Amount</TableHead>
                      <TableHead>Sale Amount</TableHead>
                      <TableHead>Collection</TableHead>
                      <TableHead>Token ID</TableHead>
                      <TableHead>Seller</TableHead>
                      <TableHead>Buyer</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>TX Hash</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredFees.map((fee) => {
                      const explorerBase = getExplorerUrl(fee.currency);
                      const isMonad = fee.currency === 'MON';
                      return (
                        <TableRow key={fee.id}>
                          <TableCell>{getTransactionTypeBadge(fee.transaction_type)}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={isMonad ? 'border-purple-500 text-purple-500' : 'border-blue-500 text-blue-500'}>
                              {isMonad ? 'Monad' : 'Gravity'}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-semibold text-primary">
                            {Number(fee.fee_amount).toFixed(4)} {fee.currency}
                          </TableCell>
                          <TableCell>
                            {fee.total_sale_amount ? `${Number(fee.total_sale_amount).toFixed(2)} ${fee.currency}` : '-'}
                          </TableCell>
                          <TableCell>
                            {fee.collection_address ? (
                              <a
                                href={`${explorerBase}/address/${fee.collection_address}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-blue-500 hover:underline"
                              >
                                {fee.collection_address.slice(0, 10)}...
                              </a>
                            ) : '-'}
                          </TableCell>
                          <TableCell>{fee.token_id ?? '-'}</TableCell>
                          <TableCell>
                            {fee.seller_address ? (
                              <code className="text-xs">{fee.seller_address.slice(0, 8)}...</code>
                            ) : '-'}
                          </TableCell>
                          <TableCell>
                            {fee.buyer_address ? (
                              <code className="text-xs">{fee.buyer_address.slice(0, 8)}...</code>
                            ) : '-'}
                          </TableCell>
                          <TableCell className="text-sm">{formatDate(fee.created_at)}</TableCell>
                          <TableCell>
                            {fee.transaction_hash ? (
                              <a 
                                href={`${explorerBase}/tx/${fee.transaction_hash}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-blue-500 hover:underline"
                              >
                                {fee.transaction_hash.slice(0, 8)}...
                              </a>
                            ) : '-'}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
