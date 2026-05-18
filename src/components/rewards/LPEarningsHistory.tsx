import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  History, 
  Gift, 
  Package, 
  Ticket, 
  Gamepad2, 
  Diamond, 
  Sparkles, 
  Crown,
  ChevronDown,
  ChevronUp,
  Clock,
  TrendingUp,
  Filter,
  Calendar,
  Loader2,
  AlertCircle,
  ExternalLink,
  Palette
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { getLPAwardHistory, getLPPurchaseHistory } from '@/services/lpPurchaseApi';
import { supabase } from '@/integrations/supabase/client';

// Types
interface LPEarning {
  id: string;
  amount: number;
  source: 'daily_claim' | 'mystery_box' | 'raffle' | 'reward_card' | 'lumio_doll' | 'nft_bonus' | 'lp_mint' | 'other';
  sourceLabel: string;
  sourceIcon: React.ReactNode;
  title: string;
  description?: string;
  timestamp: string;
  type: 'earn' | 'spend';
}

// Source configuration with icons and colors
const SOURCE_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string; bgColor: string }> = {
  daily_claim: {
    label: 'Daily Claim',
    icon: <Diamond className="w-4 h-4" />,
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-500/20',
  },
  mystery_box: {
    label: 'Mystery Box',
    icon: <Package className="w-4 h-4" />,
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/20',
  },
  raffle: {
    label: 'Raffle',
    icon: <Ticket className="w-4 h-4" />,
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/20',
  },
  reward_card: {
    label: 'Reward Card',
    icon: <Gift className="w-4 h-4" />,
    color: 'text-lumio-primary',
    bgColor: 'bg-lumio-primary/20',
  },
  lumio_doll: {
    label: 'Lumio Doll',
    icon: <Gamepad2 className="w-4 h-4" />,
    color: 'text-pink-400',
    bgColor: 'bg-pink-500/20',
  },
  nft_bonus: {
    label: 'NFT Holder Bonus',
    icon: <Palette className="w-4 h-4" />,
    color: 'text-indigo-400',
    bgColor: 'bg-indigo-500/20',
  },
  lp_mint: {
    label: 'LP Mint',
    icon: <Sparkles className="w-4 h-4" />,
    color: 'text-green-400',
    bgColor: 'bg-green-500/20',
  },
  migration: {
    label: 'LP Migration',
    icon: <TrendingUp className="w-4 h-4" />,
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/20',
  },
  other: {
    label: 'Other',
    icon: <Crown className="w-4 h-4" />,
    color: 'text-gray-400',
    bgColor: 'bg-gray-500/20',
  },
};

// Helper to determine source from reward_type or item_id
function determineSource(rewardType: string, itemId?: string, title?: string): LPEarning['source'] {
  const type = rewardType?.toLowerCase() || '';
  const id = itemId?.toLowerCase() || '';
  const name = title?.toLowerCase() || '';

  if (type.includes('daily') || type.includes('claim') || id.includes('daily-claim') || id.includes('lp-claim')) {
    return 'daily_claim';
  }
  if (type.includes('mystery') || type.includes('box') || id.includes('mystery-box')) {
    return 'mystery_box';
  }
  if (type.includes('raffle') || id.includes('raffle')) {
    return 'raffle';
  }
  if (type.includes('doll') || id.includes('doll') || name.includes('doll')) {
    return 'lumio_doll';
  }
  if (type.includes('nft') || type.includes('holder') || id.includes('nft-holder') || name.includes('nft holder')) {
    return 'nft_bonus';
  }
  if (type.includes('mint') || id.includes('mint')) {
    return 'lp_mint';
  }
  if (type.includes('migration') || id.includes('migration')) {
    return 'migration';
  }
  if (type.includes('reward') || type.includes('card')) {
    return 'reward_card';
  }
  
  return 'other';
}

// Format relative time
function formatTimeAgo(timestamp: string): string {
  const now = new Date();
  const date = new Date(timestamp);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Custom hook to fetch all LP history
function useLPHistory(walletAddress: string | null) {
  return useQuery({
    queryKey: ['lp-full-history', walletAddress?.toLowerCase()],
    queryFn: async (): Promise<LPEarning[]> => {
      if (!walletAddress) return [];

      const earnings: LPEarning[] = [];

      // 1. Fetch from LP Award API (bot backend)
      try {
        const awardHistory = await getLPAwardHistory(walletAddress, 100);
        if (awardHistory.awards) {
          for (const award of awardHistory.awards) {
            const source = determineSource(award.reward_type, award.reward_card_id, award.reward_card_title);
            const config = SOURCE_CONFIG[source];
            
            earnings.push({
              id: `award-${award.id}`,
              amount: award.amount,
              source,
              sourceLabel: config.label,
              sourceIcon: config.icon,
              title: award.reward_card_title || config.label,
              timestamp: award.created_at,
              type: 'earn',
            });
          }
        }
      } catch (error) {
        console.warn('Failed to fetch LP award history:', error);
      }

      // 2. Fetch from LP Purchase API (spending)
      try {
        const purchaseHistory = await getLPPurchaseHistory(walletAddress, { limit: 100 });
        if (purchaseHistory.purchases) {
          for (const purchase of purchaseHistory.purchases) {
            if (purchase.status !== 'confirmed') continue;
            
            const source = determineSource(purchase.purchase_type, purchase.item_id, purchase.item_name || '');
            const config = SOURCE_CONFIG[source];
            
            earnings.push({
              id: `purchase-${purchase.transaction_id}`,
              amount: -purchase.amount,
              source,
              sourceLabel: config.label,
              sourceIcon: config.icon,
              title: purchase.item_name || `${config.label} Purchase`,
              timestamp: purchase.confirmed_at || purchase.created_at,
              type: 'spend',
            });
          }
        }
      } catch (error) {
        console.warn('Failed to fetch LP purchase history:', error);
      }

      // 3. Fetch from Supabase lp_transactions (additional local tracking)
      try {
        const { data: localTransactions } = await (supabase as any)
          .from('lp_transactions')
          .select('*')
          .ilike('user_wallet', walletAddress)
          .order('created_at', { ascending: false })
          .limit(50);
        
        if (localTransactions) {
          for (const tx of localTransactions) {
            // Avoid duplicates based on external_reference_id
            const alreadyExists = earnings.some(e => 
              e.id.includes(tx.external_reference_id) || 
              tx.external_reference_id?.includes(e.id.split('-').pop() || '')
            );
            
            // Include local migration transactions (pending/completed) and other non-cancelled entries
            if (!alreadyExists && tx.status !== 'cancelled') {
              const source = determineSource(tx.transaction_type, tx.collection_address || '', '');
              const config = SOURCE_CONFIG[source];
              const isEarn = tx.transaction_type === 'reward' || tx.transaction_type === 'game_win';
              const amount = isEarn ? tx.lp_amount : -tx.lp_amount;
              const title = tx.transaction_type?.startsWith('migration')
                ? `LP Migration${tx.status === 'pending' ? ' (reserved)' : ' (burned)'}`
                : (tx.transaction_type === 'mint' ? 'LP Mint Purchase' : config.label);

              earnings.push({
                id: `local-${tx.id}`,
                amount,
                source,
                sourceLabel: config.label,
                sourceIcon: config.icon,
                title,
                timestamp: tx.created_at,
                type: isEarn ? 'earn' : 'spend',
              });
            }
          }
        }
      } catch (error) {
        console.warn('Failed to fetch local LP transactions:', error);
      }

      // 4. Fetch Mystery Box rewards (lp_gain type)
      try {
        const { data: mysteryBoxRewards } = await (supabase as any)
          .from('user_mystery_boxes')
          .select(`
            id,
            created_at,
            opened_at,
            status,
            won_items
          `)
          .ilike('user_wallet', walletAddress)
          .eq('status', 'claimed')
          .order('opened_at', { ascending: false })
          .limit(50);
        
        if (mysteryBoxRewards) {
          for (const box of mysteryBoxRewards) {
            const wonItems = box.won_items || [];
            for (const item of wonItems) {
              if (item.item_type === 'lp_gain' && item.value_data?.amount) {
                const itemId = `mb-${box.id}-${item.item_id || item.name}`;
                if (!earnings.some(e => e.id === itemId)) {
                  earnings.push({
                    id: itemId,
                    amount: item.value_data.amount,
                    source: 'mystery_box',
                    sourceLabel: 'Mystery Box',
                    sourceIcon: SOURCE_CONFIG.mystery_box.icon,
                    title: `Mystery Box: ${item.name || 'LP Reward'}`,
                    description: item.description,
                    timestamp: box.opened_at || box.created_at,
                    type: 'earn',
                  });
                }
              }
            }
          }
        }
      } catch (error) {
        console.warn('Failed to fetch mystery box rewards:', error);
      }

      // 5. Fetch Lumio Doll wins
      try {
        const { data: dollGames } = await (supabase as any)
          .from('lumio_doll_games')
          .select('*')
          .ilike('wallet_address', walletAddress)
          .in('game_state', ['won', 'cashed_out'])
          .order('ended_at', { ascending: false })
          .limit(30);
        
        if (dollGames) {
          for (const game of dollGames) {
            if (game.total_won > 0) {
              const gameId = `doll-${game.id}`;
              if (!earnings.some(e => e.id === gameId)) {
                earnings.push({
                  id: gameId,
                  amount: game.total_won,
                  source: 'lumio_doll',
                  sourceLabel: 'Lumio Doll',
                  sourceIcon: SOURCE_CONFIG.lumio_doll.icon,
                  title: game.game_state === 'cashed_out' 
                    ? `Cashed Out at Layer ${game.final_layer}` 
                    : `Won at Layer ${game.final_layer}`,
                  timestamp: game.ended_at || game.started_at,
                  type: 'earn',
                });
              }
            }
          }
        }
      } catch (error) {
        console.warn('Failed to fetch Lumio Doll games:', error);
      }

      // Sort by timestamp (most recent first)
      earnings.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      return earnings;
    },
    enabled: !!walletAddress,
    staleTime: 30000, // 30 seconds
    refetchInterval: 60000, // Refresh every minute
  });
}

// Single earning row component
function EarningRow({ earning, isExpanded, onToggle }: { 
  earning: LPEarning; 
  isExpanded: boolean; 
  onToggle: () => void;
}) {
  const config = SOURCE_CONFIG[earning.source];
  const isPositive = earning.type === 'earn';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={cn(
        "flex items-center justify-between p-3 rounded-lg transition-all cursor-pointer hover:bg-white/5",
        isExpanded && "bg-white/5"
      )}
      onClick={onToggle}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className={cn("p-2 rounded-lg", config.bgColor)}>
          <span className={config.color}>{earning.sourceIcon}</span>
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm truncate">{earning.title}</span>
            <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 h-4 shrink-0", config.color)}>
              {earning.sourceLabel}
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>{formatTimeAgo(earning.timestamp)}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className={cn(
          "font-bold text-lg",
          isPositive ? "text-green-400" : "text-red-400"
        )}>
          {isPositive ? '+' : ''}{earning.amount} LP
        </span>
      </div>
    </motion.div>
  );
}

// Stats summary component
function HistoryStats({ earnings }: { earnings: LPEarning[] }) {
  const stats = useMemo(() => {
    const totalEarned = earnings
      .filter(e => e.type === 'earn')
      .reduce((sum, e) => sum + e.amount, 0);
    
    const totalSpent = Math.abs(earnings
      .filter(e => e.type === 'spend')
      .reduce((sum, e) => sum + e.amount, 0));
    
    const sourceBreakdown = earnings
      .filter(e => e.type === 'earn')
      .reduce((acc, e) => {
        acc[e.source] = (acc[e.source] || 0) + e.amount;
        return acc;
      }, {} as Record<string, number>);
    
    const topSource = Object.entries(sourceBreakdown)
      .sort(([, a], [, b]) => b - a)[0];
    
    return { totalEarned, totalSpent, sourceBreakdown, topSource };
  }, [earnings]);

  if (earnings.length === 0) return null;

  return (
    <div className="grid grid-cols-3 gap-3 mb-4">
      <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
        <div className="text-xs text-green-400/70 mb-1">Total Earned</div>
        <div className="text-xl font-bold text-green-400">+{stats.totalEarned} LP</div>
      </div>
      <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
        <div className="text-xs text-red-400/70 mb-1">Total Spent</div>
        <div className="text-xl font-bold text-red-400">-{stats.totalSpent} LP</div>
      </div>
      <div className={cn("p-3 rounded-lg border", SOURCE_CONFIG[stats.topSource?.[0] || 'other'].bgColor, "border-white/10")}>
        <div className="text-xs text-muted-foreground mb-1">Top Source</div>
        <div className="flex items-center gap-1">
          <span className={SOURCE_CONFIG[stats.topSource?.[0] || 'other'].color}>
            {SOURCE_CONFIG[stats.topSource?.[0] || 'other'].icon}
          </span>
          <span className="text-sm font-semibold truncate">
            {SOURCE_CONFIG[stats.topSource?.[0] || 'other'].label}
          </span>
        </div>
      </div>
    </div>
  );
}

// Main component
interface LPEarningsHistoryProps {
  walletAddress: string | null;
  className?: string;
  defaultExpanded?: boolean;
  maxItems?: number;
}

export function LPEarningsHistory({ 
  walletAddress, 
  className,
  defaultExpanded = true,
  maxItems = 20
}: LPEarningsHistoryProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [filter, setFilter] = useState<'all' | 'earn' | 'spend'>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: earnings, isLoading, error } = useLPHistory(walletAddress);

  // Apply filters
  const filteredEarnings = useMemo(() => {
    if (!earnings) return [];
    
    let result = earnings;
    
    // Type filter
    if (filter !== 'all') {
      result = result.filter(e => e.type === filter);
    }
    
    // Source filter
    if (sourceFilter !== 'all') {
      result = result.filter(e => e.source === sourceFilter);
    }
    
    return result.slice(0, maxItems);
  }, [earnings, filter, sourceFilter, maxItems]);

  // Get unique sources for filter dropdown
  const availableSources = useMemo(() => {
    if (!earnings) return [];
    const sources = new Set(earnings.map(e => e.source));
    return Array.from(sources);
  }, [earnings]);

  if (!walletAddress) {
    return (
      <Card className={cn("bg-card/50 backdrop-blur border-border/50", className)}>
        <CardContent className="p-6 text-center">
          <AlertCircle className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
          <p className="text-muted-foreground">Connect your wallet to view LP history</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("bg-card/50 backdrop-blur border-border/50 overflow-hidden", className)}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <History className="w-5 h-5 text-lumio-primary" />
            LP Earnings History
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="h-8 w-8 p-0"
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </Button>
        </div>
      </CardHeader>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <CardContent className="pt-2">
              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map(i => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              ) : error ? (
                <div className="text-center py-6">
                  <AlertCircle className="w-10 h-10 mx-auto mb-3 text-red-500" />
                  <p className="text-muted-foreground">Failed to load history</p>
                </div>
              ) : earnings && earnings.length > 0 ? (
                <>
                  {/* Stats Summary */}
                  <HistoryStats earnings={earnings} />

                  {/* Filters */}
                  <div className="flex gap-2 mb-4">
                    <Select value={filter} onValueChange={(v: any) => setFilter(v)}>
                      <SelectTrigger className="w-[120px] h-8 text-xs">
                        <Filter className="w-3 h-3 mr-1" />
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        <SelectItem value="earn">Earned</SelectItem>
                        <SelectItem value="spend">Spent</SelectItem>
                      </SelectContent>
                    </Select>

                    <Select value={sourceFilter} onValueChange={setSourceFilter}>
                      <SelectTrigger className="w-[150px] h-8 text-xs">
                        <SelectValue placeholder="All Sources" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Sources</SelectItem>
                        {availableSources.map(source => (
                          <SelectItem key={source} value={source}>
                            <span className="flex items-center gap-2">
                              {SOURCE_CONFIG[source].icon}
                              {SOURCE_CONFIG[source].label}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Earnings List */}
                  <div className="space-y-1 max-h-[400px] overflow-y-auto pr-1">
                    <AnimatePresence mode="popLayout">
                      {filteredEarnings.map(earning => (
                        <EarningRow
                          key={earning.id}
                          earning={earning}
                          isExpanded={expandedId === earning.id}
                          onToggle={() => setExpandedId(expandedId === earning.id ? null : earning.id)}
                        />
                      ))}
                    </AnimatePresence>
                  </div>

                  {filteredEarnings.length === 0 && (
                    <div className="text-center py-8">
                      <Filter className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
                      <p className="text-sm text-muted-foreground">No matching transactions</p>
                    </div>
                  )}

                  {earnings.length > maxItems && (
                    <div className="text-center pt-4 border-t border-border/50 mt-4">
                      <p className="text-xs text-muted-foreground">
                        Showing {Math.min(filteredEarnings.length, maxItems)} of {earnings.length} transactions
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-8">
                  <TrendingUp className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                  <h3 className="font-semibold mb-1">No LP Activity Yet</h3>
                  <p className="text-sm text-muted-foreground">
                    Start earning LP from Daily Claims, Mystery Boxes, and more!
                  </p>
                </div>
              )}
            </CardContent>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

export default LPEarningsHistory;
