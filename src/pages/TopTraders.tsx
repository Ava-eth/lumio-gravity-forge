import { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Trophy, TrendingUp, Users, Coins, ShoppingCart, Gavel, Layers, Crown, Medal, Award, User, ChevronRight, Gift, ArrowRight, Diamond } from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { useMarketplaceStats, useMarketplaceLeaderboard, LeaderboardMetric, LeaderboardUser } from '@/hooks/useMarketplaceAPI';
import { useWallet } from '@/hooks/useWallet';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { formatGAmount } from '@/hooks/useGTokenPrice';
import { UsdEquivalent, LP_PRICE_USD } from '@/components/ui/UsdEquivalent';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
const truncateAddress = (address: string) => `${address.slice(0, 6)}...${address.slice(-4)}`;
const formatNumber = (num: number) => new Intl.NumberFormat('en-US').format(num);
const metricConfig: Record<LeaderboardMetric, {
  label: string;
  icon: React.ReactNode;
  valueLabel: string;
}> = {
  overall: {
    label: 'Overall',
    icon: <Trophy className="h-4 w-4" />,
    valueLabel: 'LP Level'
  },
  sales: {
    label: 'Top Sellers',
    icon: <TrendingUp className="h-4 w-4" />,
    valueLabel: 'Sales'
  },
  earned: {
    label: 'Top Earners',
    icon: <Coins className="h-4 w-4" />,
    valueLabel: 'Earned'
  },
  mints: {
    label: 'Top Minters',
    icon: <Layers className="h-4 w-4" />,
    valueLabel: 'Mints'
  },
  purchases: {
    label: 'Top Buyers',
    icon: <ShoppingCart className="h-4 w-4" />,
    valueLabel: 'Purchases'
  },
  spent: {
    label: 'Top Spenders',
    icon: <Coins className="h-4 w-4" />,
    valueLabel: 'Spent'
  },
  collections: {
    label: 'Top Creators',
    icon: <Gavel className="h-4 w-4" />,
    valueLabel: 'Collections'
  }
};

// LP Level styling configuration
const getLPLevelStyle = (level: number | null | undefined) => {
  if (!level) return {
    bg: '',
    border: '',
    text: '',
    glow: ''
  };
  if (level >= 10) return {
    bg: 'bg-gradient-to-r from-yellow-500/20 via-amber-500/15 to-orange-500/10',
    border: 'border-l-4 border-l-yellow-500',
    text: 'text-yellow-500',
    glow: 'shadow-[0_0_15px_rgba(234,179,8,0.3)]'
  };
  if (level >= 7) return {
    bg: 'bg-gradient-to-r from-purple-500/15 to-violet-500/5',
    border: 'border-l-4 border-l-purple-500',
    text: 'text-purple-500',
    glow: ''
  };
  if (level >= 5) return {
    bg: 'bg-gradient-to-r from-blue-500/10 to-cyan-500/5',
    border: 'border-l-4 border-l-blue-500',
    text: 'text-blue-500',
    glow: ''
  };
  if (level >= 3) return {
    bg: 'bg-gradient-to-r from-emerald-500/10 to-green-500/5',
    border: 'border-l-4 border-l-emerald-500',
    text: 'text-emerald-500',
    glow: ''
  };
  return {
    bg: 'bg-muted/20',
    border: 'border-l-4 border-l-muted-foreground/30',
    text: 'text-muted-foreground',
    glow: ''
  };
};
function RankBadge({
  rank
}: {
  rank: number;
}) {
  if (rank === 1) return <Crown className="h-5 w-5 text-yellow-500" />;
  if (rank === 2) return <Medal className="h-5 w-5 text-gray-400" />;
  if (rank === 3) return <Award className="h-5 w-5 text-amber-600" />;
  return <span className="text-muted-foreground font-medium">#{rank}</span>;
}
function LPBadge({
  lpData
}: {
  lpData: {
    total_lp: number;
    level: number;
    rank: number;
  } | null;
}) {
  if (!lpData || lpData.total_lp <= 0) return null;
  const style = getLPLevelStyle(lpData.level);
  return <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${style.text} bg-current/10`}>
      {lpData.level > 0 && <><span>Lv.{lpData.level}</span><span className="opacity-70">•</span></>}
      <span>{formatNumber(lpData.total_lp)} LP</span>
    </div>;
}
function MyStatsCard({ metric, leaderboardData }: { metric: LeaderboardMetric; leaderboardData: LeaderboardUser[] | undefined }) {
  const { address, user } = useWallet();
  const navigate = useNavigate();
  
  const myData = useMemo(() => {
    if (!address || !leaderboardData) return null;
    return leaderboardData.find(u => u.wallet_address.toLowerCase() === address.toLowerCase());
  }, [address, leaderboardData]);
  
  if (!address) {
    return (
      <Card className="mb-6 bg-transparent border-border">
        <CardContent className="py-6">
          <div className="text-center text-muted-foreground">
            <p>Connect your wallet to see your ranking</p>
          </div>
        </CardContent>
      </Card>
    );
  }
  
  if (!myData) {
    return (
      <Card className="mb-6 bg-transparent border-border">
        <CardContent className="py-4 sm:py-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
            <Avatar className="h-12 w-12 sm:h-14 sm:w-14 border-2 border-border">
              {user?.avatar_url ? (
                <AvatarImage src={user.avatar_url} alt="Your avatar" />
              ) : (
                <AvatarFallback><User className="h-5 w-5 sm:h-6 sm:w-6" /></AvatarFallback>
              )}
            </Avatar>
            <div className="flex-1">
              <p className="font-medium text-foreground text-sm sm:text-base">
                {user?.display_name || truncateAddress(address)}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Not ranked yet. Start trading or connect Discord to earn LP!
              </p>
            </div>
            <div className="flex gap-4 sm:gap-6 mt-2 sm:mt-0">
              <div className="text-left sm:text-right">
                <p className="text-xs text-muted-foreground">My Rank</p>
                <p className="text-lg sm:text-xl font-bold text-muted-foreground">--</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs text-muted-foreground">{metricConfig[metric].valueLabel}</p>
                <p className="text-lg sm:text-xl font-bold text-muted-foreground">0</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }
  
  const lpStyle = getLPLevelStyle(myData.lp_data?.level);
  const formatValue = () => {
    if (metric === 'overall') return `${formatNumber(myData.lp_data?.total_lp || 0)} LP`;
    if (metric === 'earned' || metric === 'spent') return formatGAmount(myData.metric_value);
    return formatNumber(myData.metric_value);
  };
  
  return (
    <Card 
      className={`mb-6 border-border cursor-pointer transition-all hover:scale-[1.01] ${
        myData.lp_data?.level ? `${lpStyle.bg} ${lpStyle.border} ${lpStyle.glow}` : 'bg-transparent'
      }`}
      onClick={() => navigate(`/profile/${address}`)}
    >
      <CardContent className="py-4 sm:py-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
          <Avatar className={`h-12 w-12 sm:h-14 sm:w-14 border-2 ${myData.lp_data?.level && myData.lp_data.level >= 10 ? 'border-yellow-500' : 'border-border'}`}>
            {myData.avatar_url || user?.avatar_url ? (
              <AvatarImage src={myData.avatar_url || user?.avatar_url} alt="Your avatar" />
            ) : (
              <AvatarFallback><User className="h-5 w-5 sm:h-6 sm:w-6" /></AvatarFallback>
            )}
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-foreground text-base sm:text-lg truncate">
                {myData.display_name || user?.display_name || truncateAddress(address)}
              </p>
              <LPBadge lpData={myData.lp_data} />
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">{truncateAddress(address)}</p>
          </div>
          <div className="flex gap-4 sm:gap-6 mt-2 sm:mt-0">
            <div className="text-left sm:text-right">
              <p className="text-xs text-muted-foreground">My Rank</p>
              <div className="flex items-center gap-1">
                <p className="text-xl sm:text-2xl font-bold text-foreground">#{myData.rank}</p>
                <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-muted-foreground">{metricConfig[metric].valueLabel}</p>
              <p className="text-xl sm:text-2xl font-bold text-foreground">{formatValue()}</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatsOverview() {
  const {
    data: stats,
    isLoading
  } = useMarketplaceStats();
  
  // Fetch actual user count from database (not API)
  const { data: activeUsersCount } = useQuery({
    queryKey: ['active-users-count'],
    queryFn: async () => {
      const { count } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true });
      return count || 0;
    },
    staleTime: 60000, // 1 minute
  });
  
  if (isLoading) {
    return <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[...Array(4)].map((_, i) => <Card key={i} className="bg-transparent border-border">
            <CardContent className="p-6">
              <Skeleton className="h-8 w-24 mb-2" />
              <Skeleton className="h-4 w-16" />
            </CardContent>
          </Card>)}
      </div>;
  }
  if (!stats) return null;
  const statCards = [{
    label: 'Total Volume',
    value: formatGAmount(stats.total_volume),
    icon: null,
    highlight: true,
    largeLabel: true
  }, {
    label: 'Total Sales',
    value: formatNumber(stats.total_sales),
    icon: <ShoppingCart className="h-5 w-5" />
  }, {
    label: 'Active Users',
    value: formatNumber(activeUsersCount ?? stats.total_users),
    icon: <Users className="h-5 w-5" />
  }, {
    label: 'Collections',
    value: formatNumber(stats.total_collections_deployed),
    icon: <Layers className="h-5 w-5" />
  }];
  return <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
      {statCards.map((stat, i) => <Card key={i} className={`bg-transparent border-border transition-all hover:scale-105 ${stat.highlight ? 'border-primary/30' : ''}`}>
          <CardContent className="p-6">
            <div className="flex items-center gap-2 mb-2">
              {stat.icon}
              <span className={stat.largeLabel ? "text-base font-semibold text-foreground" : "text-sm text-muted-foreground"}>{stat.label}</span>
            </div>
            <p className="text-2xl font-bold text-foreground">
              {stat.value}
            </p>
          </CardContent>
        </Card>)}
    </div>;
}
function LeaderboardTable({
  metric
}: {
  metric: LeaderboardMetric;
}) {
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const {
    data,
    isLoading,
    error
  } = useMarketplaceLeaderboard(metric, 10000); // Get all users (no practical limit)
  const navigate = useNavigate();
  const config = metricConfig[metric];

  // Debug logging
  useEffect(() => {
    console.log('[LeaderboardTable] State:', { 
      metric, 
      isLoading, 
      hasData: !!data,
      leaderboardLength: data?.leaderboard?.length || 0,
      errorMessage: error?.message
    });
  }, [metric, isLoading, data, error]);

  // Calculate pagination
  const totalUsers = data?.leaderboard?.length || 0;
  const totalPages = Math.ceil(totalUsers / pageSize);
  const startIndex = (page - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedUsers = data?.leaderboard?.slice(startIndex, endIndex) || [];

  // Reset page when metric changes
  useEffect(() => {
    setPage(1);
  }, [metric]);
  if (isLoading) {
    return <div className="space-y-3">
        {[...Array(10)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
      </div>;
  }
  if (error) {
    return <div className="text-center py-12 text-muted-foreground">
        <Trophy className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p className="font-medium mb-2 text-red-400">Error loading leaderboard</p>
        <p className="text-sm max-w-md mx-auto text-red-300/70">{error.message}</p>
      </div>;
  }
  if (!data?.leaderboard?.length) {
    return <div className="text-center py-12 text-muted-foreground">
        <Trophy className="h-12 w-12 mx-auto mb-4 opacity-50" />
        {metric === 'overall' ? <>
            <p className="font-medium mb-2">No verified users yet</p>
            <p className="text-sm max-w-md mx-auto">
              Connect your Discord to Lumio Marketplace to appear on the Overall leaderboard and earn LP rewards!
            </p>
          </> : <p>No traders data available yet</p>}
      </div>;
  }
  const formatMetricValue = (user: LeaderboardUser) => {
    if (metric === 'overall') {
      return `${formatNumber(user.lp_data?.total_lp || 0)} LP`;
    }
    if (metric === 'earned' || metric === 'spent') {
      return formatGAmount(user.metric_value);
    }
    return formatNumber(user.metric_value);
  };
  return <div className="rounded-lg border border-border overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/30 hover:bg-muted/30">
            <TableHead className="w-16">Rank</TableHead>
            <TableHead>Trader</TableHead>
            <TableHead className="text-right">{config.valueLabel}</TableHead>
            <TableHead className="text-right hidden md:table-cell">Total Earned</TableHead>
            <TableHead className="text-right hidden md:table-cell">Sales</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {paginatedUsers.map(user => {
          const lpStyle = getLPLevelStyle(user.lp_data?.level);
          const hasLP = user.lp_data && user.lp_data.level > 0;
          return <TableRow key={user.rank} onClick={() => navigate(`/profile/${user.wallet_address}`)} className={`transition-all cursor-pointer hover:bg-muted/50 ${hasLP ? `${lpStyle.bg} ${lpStyle.border} ${lpStyle.glow}` : ''} ${user.rank <= 3 && !hasLP ? 'bg-gradient-to-r from-primary/5 to-transparent' : ''}`}>
                <TableCell>
                  <div className="flex items-center justify-center w-8">
                    <RankBadge rank={user.rank} />
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    {/* User Avatar */}
                    {user.avatar_url ? <img src={user.avatar_url} alt={user.display_name || 'User'} className={`w-8 h-8 rounded-full object-cover ${hasLP && lpStyle.glow ? 'ring-2 ring-yellow-500/50' : ''}`} /> : <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                        <User className="w-4 h-4 text-muted-foreground" />
                      </div>}
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">
                          {user.display_name || truncateAddress(user.wallet_address)}
                        </span>
                        <LPBadge lpData={user.lp_data} />
                      </div>
                      {user.display_name && <span className="text-xs text-muted-foreground">
                          {truncateAddress(user.wallet_address)}
                        </span>}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <Badge variant="secondary" className="font-mono">
                    {formatMetricValue(user)}
                  </Badge>
                </TableCell>
                <TableCell className="text-right hidden md:table-cell text-muted-foreground">
                  <div className="flex flex-col items-end">
                    <span>{formatNumber(user.lp_data?.total_lp || 0)} LP</span>
                    <UsdEquivalent amount={user.lp_data?.total_lp} tokenPriceUsd={LP_PRICE_USD} size="xs" />
                  </div>
                </TableCell>
                <TableCell className="text-right hidden md:table-cell text-muted-foreground">
                  {formatNumber(user.total_sales)}
                </TableCell>
              </TableRow>;
        })}
        </TableBody>
      </Table>
      
      {/* Pagination */}
      {totalPages > 1 && <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-transparent">
          <span className="text-sm text-muted-foreground">
            Showing {startIndex + 1}-{Math.min(endIndex, totalUsers)} of {totalUsers} users
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
              Previous
            </Button>
            <span className="text-sm text-muted-foreground px-2">
              Page {page} of {totalPages}
            </span>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
              Next
            </Button>
          </div>
        </div>}
    </div>;
}
export default function TopTraders() {
  const [selectedMetric, setSelectedMetric] = useState<LeaderboardMetric>('overall');
  const { data: leaderboardData } = useMarketplaceLeaderboard(selectedMetric, 10000); // Get all users
  const { user } = useWallet();
  
  return <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* My Stats Card */}
        <MyStatsCard metric={selectedMetric} leaderboardData={leaderboardData?.leaderboard} />

        {/* Daily LP Claim Redirect Banner */}
        <div className="mb-6">
          <Card className="relative overflow-hidden bg-gradient-to-r from-cyan-500/10 via-blue-500/5 to-transparent border-cyan-500/30 hover:border-cyan-500/50 transition-all duration-300">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-14 h-14 rounded-full bg-cyan-500/20 border border-cyan-500/30">
                    <Diamond className="w-7 h-7 text-cyan-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-xl font-bold text-white">Daily LP Claims Moved!</h3>
                      <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30 text-xs">
                        NEW LOCATION
                      </Badge>
                    </div>
                    <p className="text-muted-foreground">
                      Daily LP claims are now in the <span className="text-cyan-400 font-medium">Rewards Hub</span> — plus Mystery Boxes, Raffles & more ways to earn!
                    </p>
                  </div>
                </div>
                <Link to="/rewards?section=overview">
                  <Button className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white font-semibold px-6 shadow-lg shadow-cyan-500/25">
                    <Gift className="w-5 h-5 mr-2" />
                    Go to Rewards Hub
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            </CardContent>
            {/* Decorative elements */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-1/2 w-24 h-24 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />
          </Card>
        </div>

        {/* Stats Overview */}
        <StatsOverview />

        {/* Leaderboard Section */}
        <Card className="bg-transparent border-border">
          <CardHeader className="pb-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                {metricConfig[selectedMetric].icon}
                {metricConfig[selectedMetric].label}
              </CardTitle>
              
              <Tabs value={selectedMetric} onValueChange={v => setSelectedMetric(v as LeaderboardMetric)}>
                <TabsList className="flex flex-nowrap overflow-x-auto md:grid md:grid-cols-7 h-auto gap-1 bg-transparent pb-1 -mx-2 px-2 md:mx-0 md:px-0">
                  {(Object.keys(metricConfig) as LeaderboardMetric[]).map(metric => <TabsTrigger key={metric} value={metric} className="text-xs md:text-sm px-3 md:px-4 py-2 rounded-xl border border-border whitespace-nowrap shrink-0 data-[state=active]:bg-foreground data-[state=active]:text-background data-[state=active]:border-transparent data-[state=inactive]:bg-transparent data-[state=inactive]:text-foreground hover:bg-muted/50 transition-colors">
                      <span className="hidden md:inline">{metricConfig[metric].label.replace('Top ', '')}</span>
                      <span className="md:hidden">{metricConfig[metric].valueLabel}</span>
                    </TabsTrigger>)}
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>
          <CardContent>
            <LeaderboardTable metric={selectedMetric} />
          </CardContent>
        </Card>

        {/* Footer Note */}
        <p className="text-center text-sm text-muted-foreground mt-8">
          Data refreshes automatically every 30 seconds • Rankings based on verified marketplace activity
        </p>
      </div>

      <Footer />
    </div>;
}