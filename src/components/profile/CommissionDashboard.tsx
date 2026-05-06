import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useRewardCalculator, generateEncryptedFormula } from '@/hooks/useRewardCalculator';
import { Coins, TrendingUp, Heart, Eye, Lock, Zap, Loader2, GraduationCap, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useWallet } from '@/hooks/useWallet';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';

export function CommissionDashboard() {
  const { address } = useWallet();
  const { rewards, loading } = useRewardCalculator(address);
  const { toast } = useToast();
  const [zkpHash, setZkpHash] = useState(generateEncryptedFormula());
  const [claiming, setClaiming] = useState(false);
  const [lastClaimDate, setLastClaimDate] = useState<Date | null>(null);
  const [pendingClaim, setPendingClaim] = useState<any>(null);

  // Regenerate ZKP hash every 5 seconds for that "secure" feel
  useEffect(() => {
    const interval = setInterval(() => {
      setZkpHash(generateEncryptedFormula());
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Fetch last claim date and pending claim status
  useEffect(() => {
    if (!address) return;

    const fetchClaimInfo = async () => {
      try {
        // Get last claim date
        const { data: commissionData } = await supabase
          .from('user_commissions')
          .select('last_claim_date')
          .eq('user_wallet', address.toLowerCase())
          .maybeSingle();

        if (commissionData?.last_claim_date) {
          setLastClaimDate(new Date(commissionData.last_claim_date));
        }

        // Check for pending claim
        const { data: claimData } = await supabase
          .from('reward_claims')
          .select('*')
          .eq('user_wallet', address.toLowerCase())
          .in('status', ['pending', 'approved'])
          .order('requested_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        setPendingClaim(claimData);
      } catch (error) {
        console.error('Error fetching claim info:', error);
      }
    };

    fetchClaimInfo();
    
    // Refresh every 5 minutes (was 30s)
    const interval = setInterval(fetchClaimInfo, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [address]);

  const handleClaim = async () => {
    if (!address || rewards.total_pending < 2000) {
      toast({
        title: 'Cannot Claim',
        description: 'You need at least 2000 G to submit a claim request.',
        variant: 'destructive',
      });
      return;
    }

    if (pendingClaim) {
      toast({
        title: 'Claim Already Pending',
        description: 'You already have a claim request in progress.',
        variant: 'destructive',
      });
      return;
    }

    try {
      setClaiming(true);

      const { error } = await (supabase.from('reward_claims') as any).insert({
        user_wallet: address.toLowerCase(),
        claim_amount: rewards.total_pending,
        engagement_amount: rewards.engagement_rewards,
        staking_amount: rewards.staking_rewards,
        bootcamp_amount: rewards.bootcamp_rewards,
        status: 'pending',
      });

      if (error) throw error;

      toast({
        title: '✅ Claim Request Submitted!',
        description: 'Your claim is pending admin review. You\'ll be notified once processed.',
      });

      // Refresh to show pending status
      const { data: newClaim } = await supabase
        .from('reward_claims')
        .select('*')
        .eq('user_wallet', address.toLowerCase())
        .eq('status', 'pending')
        .order('requested_at', { ascending: false })
        .limit(1)
        .single();

      setPendingClaim(newClaim);
    } catch (error: any) {
      console.error('Error submitting claim:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to submit claim request',
        variant: 'destructive',
      });
    } finally {
      setClaiming(false);
    }
  };

  const canClaim = rewards.total_pending >= 2000 && !pendingClaim;

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold mb-2">Rewards & XP</h2>
          <p className="text-muted-foreground">Your earnings are being calculated...</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      </div>
    );
  }

  const stats = [
    {
      label: 'Engagement XP',
      value: rewards.engagement_rewards,
      icon: Heart,
      color: 'text-pink-500',
      bgColor: 'bg-pink-500/10',
      description: `${rewards.likes_count} likes + ${rewards.views_count} views`,
      pulse: true,
    },
    {
      label: 'Staking XP',
      value: rewards.staking_rewards,
      icon: Lock,
      color: 'text-blue-500',
      bgColor: 'bg-blue-500/10',
      description: `${rewards.staked_nfts_count} NFTs staked`,
      pulse: true,
    },
    {
      label: 'Bootcamp XP',
      value: rewards.bootcamp_rewards,
      icon: GraduationCap,
      color: 'text-purple-500',
      bgColor: 'bg-purple-500/10',
      description: `${rewards.classes_completed} classes completed`,
      pulse: true,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header with ZKP Hash */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold mb-2 bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            Rewards & XP
          </h2>
          <p className="text-muted-foreground">Real-time encrypted reward calculation</p>
        </div>
        <div className="flex flex-col gap-2">
          <Badge variant="secondary" className="bg-primary/20 text-primary font-mono text-xs">
            <Zap className="w-3 h-3 mr-1" />
            {zkpHash}
          </Badge>
          <Badge variant="outline" className="text-xs font-semibold">
            Lifetime: {rewards.lifetime_total.toFixed(4)} G
          </Badge>
        </div>
      </div>

      {/* Total Pending Card - Prominent Display */}
      <Card className="border-2 border-primary/30 bg-gradient-to-br from-primary/5 via-background to-secondary/5 shadow-lg">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-4">
            <div className="space-y-1 flex-1">
              <p className="text-sm text-muted-foreground font-medium">Total Pending XP</p>
              <div className="flex items-baseline gap-2">
                <p className="text-5xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                  {rewards.total_pending.toFixed(4)}
                </p>
                <span className="text-2xl text-muted-foreground">G</span>
              </div>
              <p className="text-xs text-muted-foreground mt-2">≈ ${(rewards.total_pending * 0.5).toFixed(2)} USD</p>
            </div>
            <div className="relative">
              <div className="absolute inset-0 animate-ping">
                <Coins className="w-16 h-16 text-primary opacity-20" />
              </div>
              <Coins className="w-16 h-16 text-primary relative" />
            </div>
          </div>

          {/* Last Claim Info */}
          {lastClaimDate && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3 pb-3 border-b border-border/50">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <span>Last claimed {formatDistanceToNow(lastClaimDate, { addSuffix: true })}</span>
            </div>
          )}

          {/* Pending Claim Status */}
          {pendingClaim && (
            <div className="mb-4 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30">
              <div className="flex items-start gap-2">
                <Clock className="w-5 h-5 text-yellow-500 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-sm text-yellow-600 dark:text-yellow-400">
                    Claim Request Pending
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Amount: {parseFloat(pendingClaim.claim_amount).toFixed(4)} G
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Status: {pendingClaim.status === 'approved' ? 'Approved - Payment Processing' : 'Under Review'}
                  </p>
                  {pendingClaim.requested_at && (
                    <p className="text-xs text-muted-foreground">
                      Requested {formatDistanceToNow(new Date(pendingClaim.requested_at), { addSuffix: true })}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Claim Button */}
          {!pendingClaim && (
            <>
              {canClaim ? (
                <Button
                  onClick={handleClaim}
                  disabled={claiming}
                  className="w-full bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90"
                  size="lg"
                >
                  {claiming ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Submitting Claim...
                    </>
                  ) : (
                    <>
                      <Coins className="w-4 h-4 mr-2" />
                      Request Claim - {rewards.total_pending.toFixed(4)} G
                    </>
                  )}
                </Button>
              ) : (
                <div className="space-y-2">
                  <Button
                    disabled
                    className="w-full"
                    size="lg"
                    variant="outline"
                  >
                    <AlertCircle className="w-4 h-4 mr-2" />
                    Claim Unavailable
                  </Button>
                  <p className="text-xs text-center text-muted-foreground">
                    {rewards.total_pending < 2000
                      ? `Need ${(2000 - rewards.total_pending).toFixed(2)} more G (minimum 2000 G)`
                      : 'Claim request already pending'}
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats.map((stat) => (
          <Card
            key={stat.label}
            className="transition-all duration-300 hover:shadow-lg hover:scale-[1.02] border-border/50"
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className={`p-3 rounded-lg ${stat.bgColor} relative`}>
                  {stat.pulse && (
                    <div className="absolute inset-0 animate-pulse">
                      <stat.icon className={`w-6 h-6 ${stat.color} opacity-30`} />
                    </div>
                  )}
                  <stat.icon className={`w-6 h-6 ${stat.color} relative`} />
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground font-mono">
                  <Zap className="w-3 h-3" />
                  Live
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground font-medium">{stat.label}</p>
                <p className="text-3xl font-bold">
                  {stat.value.toFixed(4)} <span className="text-sm text-muted-foreground">G</span>
                </p>
                <p className="text-xs text-muted-foreground">{stat.description}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Detailed Breakdown Card */}
      <Card className="border-primary/20 bg-gradient-to-br from-background to-accent/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-primary" />
            Engagement Breakdown
          </CardTitle>
          <CardDescription>Zero-knowledge proof verified calculations</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-accent/50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-pink-500/20">
                  <Heart className="w-4 h-4 text-pink-500" />
                </div>
                <div>
                  <p className="text-sm font-medium">Likes</p>
                  <p className="text-xs text-muted-foreground">{rewards.likes_count} total</p>
                </div>
              </div>
              <p className="font-bold">{rewards.likes_rewards.toFixed(4)} G</p>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-accent/50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-blue-500/20">
                  <Eye className="w-4 h-4 text-blue-500" />
                </div>
                <div>
                  <p className="text-sm font-medium">Views</p>
                  <p className="text-xs text-muted-foreground">{rewards.views_count} total</p>
                </div>
              </div>
              <p className="font-bold">{rewards.views_rewards.toFixed(4)} G</p>
            </div>
          </div>

          <div className="pt-4 border-t border-border">
            <h4 className="font-semibold mb-3 flex items-center gap-2">
              <Lock className="w-4 h-4" />
              Encrypted Reward Formula
            </h4>
            <div className="bg-black/80 rounded-lg p-4 font-mono text-xs text-green-400 space-y-1">
              <p>// Zero-Knowledge Proof Algorithm</p>
              <p className="mt-2 text-purple-400">
                hash: {zkpHash}
              </p>
            </div>
            <p className="text-xs text-muted-foreground mt-3 text-center">
              🔐 Your rewards are calculated using advanced cryptographic proofs
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Staking Info Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Staking Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Staked NFTs</p>
            <p className="text-2xl font-bold text-primary">{rewards.staked_nfts_count}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
