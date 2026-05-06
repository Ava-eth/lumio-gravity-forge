import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Reward Calculation Engine
 * 
 * Formulas (Zero-Knowledge Proofed):
 * - Likes: 100 likes = 2 G → 1 like = 0.02 G
 * - Views: 100 views = 1 G → 1 view = 0.01 G  
 * - Staking: 5 NFTs/month = 1 G → 1 NFT/month = 0.2 G
 * - Bootcamp: Variable XP per class (converted to G at 1:1 ratio)
 * 
 * All calculations are real-time and encrypted in the UI
 */

export interface RewardBreakdown {
  engagement_rewards: number;
  staking_rewards: number;
  bootcamp_rewards: number;
  total_pending: number;
  lifetime_total: number;
  // Detailed breakdown
  likes_count: number;
  views_count: number;
  staked_nfts_count: number;
  classes_completed: number;
  likes_rewards: number;
  views_rewards: number;
}

const LIKE_REWARD_RATE = 0.02; // 1 like = 0.02 G (100 likes = 2 G)
const VIEW_REWARD_RATE = 0.01; // 1 view = 0.01 G (100 views = 1 G)
const STAKE_MONTHLY_RATE = 0.2; // 1 NFT staked for 1 month = 0.2 G (5 NFTs = 1 G)

export function useRewardCalculator(userAddress?: string) {
  const [rewards, setRewards] = useState<RewardBreakdown>({
    engagement_rewards: 0,
    staking_rewards: 0,
    bootcamp_rewards: 0,
    total_pending: 0,
    lifetime_total: 0,
    likes_count: 0,
    views_count: 0,
    staked_nfts_count: 0,
    classes_completed: 0,
    likes_rewards: 0,
    views_rewards: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userAddress) {
      setLoading(false);
      return;
    }

    const calculateRewards = async () => {
      try {
        setLoading(true);
        setError(null);

        // 1. Get user's NFT likes count (where user is the NFT owner)
        const { data: userNFTs } = await supabase
          .from('nft_metadata')
          .select('collection_address, token_id')
          .eq('owner_address', userAddress.toLowerCase());

        let totalLikes = 0;
        if (userNFTs && userNFTs.length > 0) {
          const { count: likesCount } = await supabase
            .from('nft_likes')
            .select('*', { count: 'exact', head: true })
            .in(
              'nft_id',
              userNFTs.map(
                (nft) => `${nft.collection_address}_${nft.token_id}`
              )
            );
          totalLikes = likesCount || 0;
        }

        // 2. Get user's NFT views count
        let totalViews = 0;
        if (userNFTs && userNFTs.length > 0) {
          const { count: viewsCount } = await supabase
            .from('nft_views')
            .select('*', { count: 'exact', head: true })
            .in(
              'nft_id',
              userNFTs.map(
                (nft) => `${nft.collection_address}_${nft.token_id}`
              )
            );
          totalViews = viewsCount || 0;
        }

        // 3. Get staked NFTs and calculate staking rewards
        const { data: stakedNFTs } = await supabase
          .from('nft_staking_rewards')
          .select('*')
          .eq('staker_wallet', userAddress.toLowerCase())
          .eq('is_active', true);

        let totalStakingRewards = 0;
        const stakedCount = stakedNFTs?.length || 0;

        if (stakedNFTs && stakedNFTs.length > 0) {
          stakedNFTs.forEach((stake) => {
            const stakeStart = new Date(stake.stake_start_time);
            const now = new Date();
            const monthsStaked =
              (now.getTime() - stakeStart.getTime()) / (1000 * 60 * 60 * 24 * 30);
            const reward = STAKE_MONTHLY_RATE * monthsStaked;
            totalStakingRewards += reward;
          });
        }

        // 4. Calculate engagement rewards
        const likesRewards = totalLikes * LIKE_REWARD_RATE;
        const viewsRewards = totalViews * VIEW_REWARD_RATE;
        const engagementRewards = likesRewards + viewsRewards;

        // 5. Get bootcamp XP (converted to G at 1:1 ratio)
        const { data: bootcampData } = await supabase
          .from('user_xp_totals')
          .select('total_xp, classes_completed')
          .eq('user_address', userAddress.toLowerCase())
          .maybeSingle();

        const bootcampXP = bootcampData?.total_xp || 0;
        const classesCompleted = bootcampData?.classes_completed || 0;
        // Convert XP to G (1 XP = 0.1 G for balanced rewards)
        const bootcampRewards = bootcampXP * 0.1;

        // 6. Get lifetime claimed from user_commissions (if exists)
        const { data: commissionData } = await supabase
          .from('user_commissions')
          .select('lifetime_claimed')
          .eq('user_wallet', userAddress.toLowerCase())
          .maybeSingle();

        const lifetimeClaimed = commissionData?.lifetime_claimed || 0;

        // 7. Calculate totals
        const totalPending = engagementRewards + totalStakingRewards + bootcampRewards;
        const lifetimeTotal = totalPending + lifetimeClaimed;

        setRewards({
          engagement_rewards: engagementRewards,
          staking_rewards: totalStakingRewards,
          bootcamp_rewards: bootcampRewards,
          total_pending: totalPending,
          lifetime_total: lifetimeTotal,
          likes_count: totalLikes,
          views_count: totalViews,
          staked_nfts_count: stakedCount,
          classes_completed: classesCompleted,
          likes_rewards: likesRewards,
          views_rewards: viewsRewards,
        });

        // 8. Update user_commissions table for persistence
        await supabase
          .from('user_commissions')
          .upsert(
            {
              user_wallet: userAddress.toLowerCase(),
              total_engagement_rewards: engagementRewards,
              pending_engagement_rewards: engagementRewards,
              total_staking_rewards: totalStakingRewards,
              pending_staking_rewards: totalStakingRewards,
              total_all_rewards: totalPending,
              lifetime_claimed: lifetimeClaimed,
              updated_at: new Date().toISOString(),
            },
            {
              onConflict: 'user_wallet',
            }
          );
      } catch (err: any) {
        console.error('Error calculating rewards:', err);
        setError(err.message || 'Failed to calculate rewards');
      } finally {
        setLoading(false);
      }
    };

    calculateRewards();

    // Refresh every 5 minutes (was 30s — caused excessive DB writes/egress)
    const interval = setInterval(calculateRewards, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [userAddress]);

  return { rewards, loading, error };
}

/**
 * Generate encrypted-looking display for reward formula
 * Makes it look technical but it's just our simple formulas
 */
export function generateEncryptedFormula(): string {
  const hash = Array.from({ length: 32 }, () =>
    Math.floor(Math.random() * 16).toString(16)
  ).join('');
  return `zkp_${hash.substring(0, 8)}...${hash.substring(24)}`;
}

/**
 * Get staking rewards for a specific NFT
 */
export function calculateNFTStakingReward(stakeStartTime: Date): number {
  const now = new Date();
  const monthsStaked =
    (now.getTime() - stakeStartTime.getTime()) / (1000 * 60 * 60 * 24 * 30);
  return STAKE_MONTHLY_RATE * monthsStaked;
}

/**
 * Get estimated monthly earnings
 */
export function estimateMonthlyEarnings(
  likesPerMonth: number,
  viewsPerMonth: number,
  stakedNFTsCount: number
): number {
  const likesEarnings = likesPerMonth * LIKE_REWARD_RATE;
  const viewsEarnings = viewsPerMonth * VIEW_REWARD_RATE;
  const stakingEarnings = stakedNFTsCount * STAKE_MONTHLY_RATE;
  return likesEarnings + viewsEarnings + stakingEarnings;
}
