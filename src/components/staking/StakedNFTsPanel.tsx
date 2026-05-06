import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { Lock, Clock, Coins, TrendingUp, Loader2 } from 'lucide-react';
import { calculateNFTStakingReward } from '@/hooks/useRewardCalculator';
import { useNFTStaking } from '@/hooks/useNFTStaking';
import { formatDistanceToNow } from 'date-fns';

interface StakedNFT {
  collection_address: string;
  token_id: number;
  stake_start_time: string;
  nft_name?: string;
  nft_image?: string;
  current_reward: number;
}

interface StakedNFTsPanelProps {
  userAddress?: string;
}

export function StakedNFTsPanel({ userAddress }: StakedNFTsPanelProps) {
  const [stakedNFTs, setStakedNFTs] = useState<StakedNFT[]>([]);
  const [loading, setLoading] = useState(true);
  const { unstakeNFT, isUnstaking } = useNFTStaking();

  useEffect(() => {
    if (!userAddress) {
      setLoading(false);
      return;
    }

    const fetchStakedNFTs = async () => {
      try {
        setLoading(true);

        // Get staked NFTs from our tracking table
        const { data: stakes } = await supabase
          .from('nft_staking_rewards')
          .select('*')
          .eq('staker_wallet', userAddress.toLowerCase())
          .eq('is_active', true);

        if (!stakes || stakes.length === 0) {
          setStakedNFTs([]);
          setLoading(false);
          return;
        }

        // Fetch NFT metadata for each staked NFT
        const nftsWithMetadata = await Promise.all(
          stakes.map(async (stake) => {
            const { data: metadata } = await supabase
              .from('nft_metadata')
              .select('name, image_url')
              .eq('collection_address', stake.collection_address.toLowerCase())
              .eq('token_id', stake.token_id)
              .maybeSingle();

            const currentReward = calculateNFTStakingReward(
              new Date(stake.stake_start_time)
            );

            return {
              collection_address: stake.collection_address,
              token_id: stake.token_id,
              stake_start_time: stake.stake_start_time,
              nft_name: metadata?.name || `NFT #${stake.token_id}`,
              nft_image: metadata?.image_url,
              current_reward: currentReward,
            };
          })
        );

        setStakedNFTs(nftsWithMetadata);
      } catch (error) {
        console.error('Error fetching staked NFTs:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStakedNFTs();

    // Refresh every 5 minutes to update rewards (was 30s)
    const interval = setInterval(fetchStakedNFTs, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [userAddress]);

  const handleUnstake = async (collectionAddress: string, tokenId: number) => {
    try {
      await unstakeNFT(collectionAddress, tokenId);
      // Refresh the list after unstaking
      setStakedNFTs((prev) =>
        prev.filter(
          (nft) =>
            !(
              nft.collection_address === collectionAddress &&
              nft.token_id === tokenId
            )
        )
      );
    } catch (error) {
      console.error('Error unstaking NFT:', error);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  if (stakedNFTs.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Lock className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <p className="text-muted-foreground">No NFTs currently staked</p>
          <p className="text-xs text-muted-foreground mt-2">
            Stake NFTs to earn rewards automatically
          </p>
        </CardContent>
      </Card>
    );
  }

  const totalRewards = stakedNFTs.reduce(
    (sum, nft) => sum + nft.current_reward,
    0
  );

  return (
    <div className="space-y-6">
      {/* Summary Card */}
      <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-background">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-primary" />
            Staked NFTs Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Total Staked</p>
              <p className="text-3xl font-bold text-primary">
                {stakedNFTs.length}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Accrued Rewards</p>
              <p className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                {totalRewards.toFixed(4)} G
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Monthly Rate</p>
              <p className="text-xl font-semibold flex items-center gap-1">
                <TrendingUp className="w-4 h-4 text-green-500" />
                {(stakedNFTs.length * 0.2).toFixed(2)} G
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Staked NFTs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {stakedNFTs.map((nft) => {
          const stakeTime = new Date(nft.stake_start_time);
          const timeStaked = formatDistanceToNow(stakeTime, {
            addSuffix: true,
          });

          return (
            <Card
              key={`${nft.collection_address}-${nft.token_id}`}
              className="group hover:shadow-lg transition-all duration-300 hover:scale-[1.02]"
            >
              <CardContent className="p-4 space-y-3">
                {/* NFT Image */}
                <div className="relative overflow-hidden rounded-lg aspect-square">
                  {nft.nft_image ? (
                    <img
                      src={nft.nft_image}
                      alt={nft.nft_name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full bg-accent flex items-center justify-center">
                      <Lock className="w-12 h-12 text-muted-foreground" />
                    </div>
                  )}
                  <div className="absolute top-2 right-2">
                    <Badge variant="secondary" className="bg-black/70 text-white backdrop-blur-sm">
                      <Lock className="w-3 h-3 mr-1" />
                      Staked
                    </Badge>
                  </div>
                </div>

                {/* NFT Info */}
                <div className="space-y-2">
                  <h3 className="font-semibold truncate">{nft.nft_name}</h3>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    {timeStaked}
                  </div>
                </div>

                {/* Reward Info */}
                <div className="bg-gradient-to-br from-primary/10 to-secondary/10 rounded-lg p-3 space-y-1">
                  <p className="text-xs text-muted-foreground">Accrued Rewards</p>
                  <p className="text-2xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                    {nft.current_reward.toFixed(4)} G
                  </p>
                  <p className="text-xs text-muted-foreground">
                    +{(0.2 / 30).toFixed(4)} G per day
                  </p>
                </div>

                {/* Unstake Button */}
                <Button
                  onClick={() =>
                    handleUnstake(nft.collection_address, nft.token_id)
                  }
                  disabled={isUnstaking}
                  variant="outline"
                  className="w-full"
                >
                  {isUnstaking ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Unstaking...
                    </>
                  ) : (
                    <>
                      <Coins className="w-4 h-4 mr-2" />
                      Unstake & Claim
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
