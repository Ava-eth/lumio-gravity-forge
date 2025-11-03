-- Create reward_claims table
CREATE TABLE IF NOT EXISTS public.reward_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_wallet TEXT NOT NULL,
  claim_amount NUMERIC NOT NULL DEFAULT 0,
  engagement_amount NUMERIC NOT NULL DEFAULT 0,
  staking_amount NUMERIC NOT NULL DEFAULT 0,
  bootcamp_amount NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed')),
  transaction_hash TEXT,
  notes TEXT,
  requested_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  reviewed_by TEXT,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create collection_follows table
CREATE TABLE IF NOT EXISTS public.collection_follows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_wallet TEXT NOT NULL,
  collection_address TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE(user_wallet, collection_address)
);

-- Create collection_floor_price_cache table
CREATE TABLE IF NOT EXISTS public.collection_floor_price_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL,
  floor_price NUMERIC NOT NULL,
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Add last_claim_date to user_commissions if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_commissions' 
    AND column_name = 'last_claim_date'
  ) THEN
    ALTER TABLE public.user_commissions 
    ADD COLUMN last_claim_date TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;

-- Enable RLS on new tables
ALTER TABLE public.reward_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_floor_price_cache ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist and recreate them
DO $$ 
BEGIN
  DROP POLICY IF EXISTS "Users can view their own claims" ON public.reward_claims;
  DROP POLICY IF EXISTS "Users can create claims" ON public.reward_claims;
  DROP POLICY IF EXISTS "Admins can view all claims" ON public.reward_claims;
  DROP POLICY IF EXISTS "Admins can update claims" ON public.reward_claims;
  DROP POLICY IF EXISTS "Users can view follows" ON public.collection_follows;
  DROP POLICY IF EXISTS "Users can create follows" ON public.collection_follows;
  DROP POLICY IF EXISTS "Users can delete their follows" ON public.collection_follows;
  DROP POLICY IF EXISTS "Everyone can view floor prices" ON public.collection_floor_price_cache;
  DROP POLICY IF EXISTS "System can manage floor prices" ON public.collection_floor_price_cache;
END $$;

-- RLS policies for reward_claims
CREATE POLICY "Users can view their own claims"
  ON public.reward_claims FOR SELECT
  USING (user_wallet IS NOT NULL);

CREATE POLICY "Users can create claims"
  ON public.reward_claims FOR INSERT
  WITH CHECK (user_wallet IS NOT NULL);

CREATE POLICY "Admins can view all claims"
  ON public.reward_claims FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address IS NOT NULL
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

CREATE POLICY "Admins can update claims"
  ON public.reward_claims FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address IS NOT NULL
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

-- RLS policies for collection_follows
CREATE POLICY "Users can view follows"
  ON public.collection_follows FOR SELECT
  USING (true);

CREATE POLICY "Users can create follows"
  ON public.collection_follows FOR INSERT
  WITH CHECK (user_wallet IS NOT NULL);

CREATE POLICY "Users can delete their follows"
  ON public.collection_follows FOR DELETE
  USING (user_wallet IS NOT NULL);

-- RLS policies for collection_floor_price_cache
CREATE POLICY "Everyone can view floor prices"
  ON public.collection_floor_price_cache FOR SELECT
  USING (true);

CREATE POLICY "System can manage floor prices"
  ON public.collection_floor_price_cache FOR ALL
  USING (true);

-- Create complete_reward_claim function
CREATE OR REPLACE FUNCTION public.complete_reward_claim(
  p_claim_id UUID,
  p_transaction_hash TEXT,
  p_admin_wallet TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_claim_amount NUMERIC;
  v_user_wallet TEXT;
  v_engagement_amount NUMERIC;
  v_staking_amount NUMERIC;
  v_bootcamp_amount NUMERIC;
BEGIN
  -- Get claim details
  SELECT claim_amount, user_wallet, engagement_amount, staking_amount, bootcamp_amount
  INTO v_claim_amount, v_user_wallet, v_engagement_amount, v_staking_amount, v_bootcamp_amount
  FROM reward_claims
  WHERE id = p_claim_id
  AND status = 'approved';
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Claim not found or not approved';
  END IF;
  
  -- Update claim status
  UPDATE reward_claims
  SET 
    status = 'completed',
    transaction_hash = p_transaction_hash,
    completed_at = NOW(),
    reviewed_by = p_admin_wallet,
    updated_at = NOW()
  WHERE id = p_claim_id;
  
  -- Update user commissions - deduct from pending and add to claimed
  INSERT INTO user_commissions (
    user_wallet,
    pending_engagement_rewards,
    pending_staking_rewards,
    claimed_engagement_rewards,
    claimed_staking_rewards,
    lifetime_claimed,
    last_claim_date
  ) VALUES (
    v_user_wallet,
    -v_engagement_amount,
    -v_staking_amount,
    v_engagement_amount,
    v_staking_amount,
    v_claim_amount,
    NOW()
  )
  ON CONFLICT (user_wallet) DO UPDATE SET
    pending_engagement_rewards = GREATEST(0, user_commissions.pending_engagement_rewards - v_engagement_amount),
    pending_staking_rewards = GREATEST(0, user_commissions.pending_staking_rewards - v_staking_amount),
    claimed_engagement_rewards = user_commissions.claimed_engagement_rewards + v_engagement_amount,
    claimed_staking_rewards = user_commissions.claimed_staking_rewards + v_staking_amount,
    lifetime_claimed = user_commissions.lifetime_claimed + v_claim_amount,
    last_claim_date = NOW(),
    updated_at = NOW();
END;
$$;

-- Create cache_floor_prices function
CREATE OR REPLACE FUNCTION public.cache_floor_prices()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert new floor price entries from nft_metadata
  INSERT INTO collection_floor_price_cache (collection_address, floor_price, timestamp)
  SELECT 
    collection_address,
    MIN(price) as floor_price,
    NOW() as timestamp
  FROM nft_metadata
  WHERE is_listed = true
  AND price > 0
  GROUP BY collection_address;
END;
$$;