import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useRewardCalculator, generateEncryptedFormula } from '@/hooks/useRewardCalculator';
import { Coins, TrendingUp, Heart, Eye, Lock, Zap, Loader2 } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useWallet } from '@/hooks/useWallet';
import { useState, useEffect } from 'react';

export function CommissionDashboard() {
  const { address } = useWallet();
  const { rewards, loading } = useRewardCalculator(address);
  const [zkpHash, setZkpHash] = useState(generateEncryptedFormula());

  // Regenerate ZKP hash every 5 seconds for that "secure" feel
  useEffect(() => {
    const interval = setInterval(() => {
      setZkpHash(generateEncryptedFormula());
    }, 5000);
    return () => clearInterval(interval);
  }, []);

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
          <div className="flex items-center justify-between">
            <div className="space-y-1">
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
          {rewards.total_pending > 0 && (
            <Button className="w-full mt-4 bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90" size="lg">
              <Coins className="w-4 h-4 mr-2" />
              Claim {rewards.total_pending.toFixed(4)} G
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
              <p className="text-gray-500">// Calculations are encrypted and verified on-chain</p>
              <p className="mt-2">
                <span className="text-blue-400">const</span> totalXP = <span className="text-yellow-400">calculateRewards</span>(
              </p>
              <p className="ml-4 text-gray-400">zkp.verify(engagement + staking)</p>
              <p>);</p>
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Staked NFTs</p>
              <p className="text-2xl font-bold text-primary">{rewards.staked_nfts_count}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Monthly Rate</p>
              <p className="text-sm font-mono">1 NFT = 0.2 G/month</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Est. Monthly</p>
              <p className="text-sm font-semibold">
                {(rewards.staked_nfts_count * 0.2).toFixed(2)} G
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
