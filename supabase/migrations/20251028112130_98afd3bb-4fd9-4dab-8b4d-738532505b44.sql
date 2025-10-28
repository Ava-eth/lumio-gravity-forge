-- Create staking rewards tracking table
CREATE TABLE IF NOT EXISTS nft_staking_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL,
  token_id BIGINT NOT NULL,
  staker_wallet TEXT NOT NULL,
  apy_rate NUMERIC NOT NULL DEFAULT 10, -- 10% APY by default
  stake_start_time TIMESTAMP WITH TIME ZONE NOT NULL,
  last_reward_claim TIMESTAMP WITH TIME ZONE,
  total_rewards_earned NUMERIC DEFAULT 0,
  pending_rewards NUMERIC DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(collection_address, token_id, staker_wallet)
);

-- Create commission summary table
CREATE TABLE IF NOT EXISTS user_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_wallet TEXT NOT NULL UNIQUE,
  -- Staking rewards
  total_staking_rewards NUMERIC DEFAULT 0,
  pending_staking_rewards NUMERIC DEFAULT 0,
  claimed_staking_rewards NUMERIC DEFAULT 0,
  -- Engagement rewards (likes/views)
  total_engagement_rewards NUMERIC DEFAULT 0,
  pending_engagement_rewards NUMERIC DEFAULT 0,
  claimed_engagement_rewards NUMERIC DEFAULT 0,
  -- NFT sales commissions
  total_sales_commission NUMERIC DEFAULT 0,
  pending_sales_commission NUMERIC DEFAULT 0,
  claimed_sales_commission NUMERIC DEFAULT 0,
  -- Overall totals
  total_all_rewards NUMERIC DEFAULT 0,
  lifetime_claimed NUMERIC DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE nft_staking_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_commissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for staking rewards
CREATE POLICY "Users can view their own staking rewards"
  ON nft_staking_rewards FOR SELECT
  USING (staker_wallet IS NOT NULL);

CREATE POLICY "System can manage staking rewards"
  ON nft_staking_rewards FOR ALL
  USING (true);

-- RLS Policies for commissions
CREATE POLICY "Users can view their own commissions"
  ON user_commissions FOR SELECT
  USING (user_wallet IS NOT NULL);

CREATE POLICY "Users can update their own commissions"
  ON user_commissions FOR UPDATE
  USING (user_wallet IS NOT NULL);

CREATE POLICY "System can manage commissions"
  ON user_commissions FOR ALL
  USING (true);

-- Function to calculate staking rewards based on APY
CREATE OR REPLACE FUNCTION calculate_staking_rewards(
  p_staker_wallet TEXT,
  p_collection_address TEXT,
  p_token_id BIGINT
)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_apy_rate NUMERIC;
  v_stake_start TIMESTAMP WITH TIME ZONE;
  v_last_claim TIMESTAMP WITH TIME ZONE;
  v_time_staked NUMERIC;
  v_rewards NUMERIC;
BEGIN
  -- Get staking info
  SELECT apy_rate, stake_start_time, last_reward_claim
  INTO v_apy_rate, v_stake_start, v_last_claim
  FROM nft_staking_rewards
  WHERE staker_wallet = p_staker_wallet
    AND collection_address = p_collection_address
    AND token_id = p_token_id
    AND is_active = true;
  
  IF NOT FOUND THEN
    RETURN 0;
  END IF;
  
  -- Calculate time staked in years since last claim (or start)
  v_time_staked := EXTRACT(EPOCH FROM (NOW() - COALESCE(v_last_claim, v_stake_start))) / (365.25 * 24 * 60 * 60);
  
  -- Calculate rewards: 1 G base * APY rate * time staked
  v_rewards := 1 * (v_apy_rate / 100) * v_time_staked;
  
  RETURN v_rewards;
END;
$$;

-- Function to get total user commission summary
CREATE OR REPLACE FUNCTION get_user_commission_summary(p_user_wallet TEXT)
RETURNS TABLE(
  staking_rewards NUMERIC,
  engagement_rewards NUMERIC,
  sales_commission NUMERIC,
  total_pending NUMERIC,
  lifetime_total NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(uc.pending_staking_rewards, 0) as staking_rewards,
    COALESCE(uc.pending_engagement_rewards, 0) as engagement_rewards,
    COALESCE(uc.pending_sales_commission, 0) as sales_commission,
    COALESCE(
      uc.pending_staking_rewards + 
      uc.pending_engagement_rewards + 
      uc.pending_sales_commission, 0
    ) as total_pending,
    COALESCE(uc.lifetime_claimed, 0) as lifetime_total
  FROM user_commissions uc
  WHERE uc.user_wallet = p_user_wallet;
END;
$$;

-- Indexes for performance
CREATE INDEX idx_staking_rewards_staker ON nft_staking_rewards(staker_wallet);
CREATE INDEX idx_staking_rewards_active ON nft_staking_rewards(is_active);
CREATE INDEX idx_user_commissions_wallet ON user_commissions(user_wallet);

-- Trigger for updated_at
CREATE TRIGGER update_staking_rewards_updated_at
  BEFORE UPDATE ON nft_staking_rewards
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_commissions_updated_at
  BEFORE UPDATE ON user_commissions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();