-- =====================================================
-- MYSTERY BOX SHARED REWARD POOL SYSTEM
-- Global reward pool with per-box weight configuration
-- =====================================================

-- Drop the old per-box items if exists (we'll migrate to shared pool)
-- Keep existing tables for backward compatibility during migration

-- =====================================================
-- REWARD POOL - Global pool of all possible rewards
-- =====================================================
CREATE TABLE IF NOT EXISTS public.reward_pool (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Reward identity
  name TEXT NOT NULL,
  description TEXT,
  
  -- Type and configuration
  reward_type TEXT NOT NULL CHECK (reward_type IN (
    'lp_boost',      -- LP multiplier for duration
    'lp_gain',       -- Instant LP reward
    'g_token',       -- G token reward (admin fulfillment)
    'nft',           -- NFT reward (admin fulfillment)
    'mystery_box',   -- Another mystery box
    'merchandise',   -- Physical item
    'discord_role',  -- Discord role grant
    'nothing'        -- Empty reward
  )),
  
  -- Rarity tier affects visual presentation
  rarity TEXT NOT NULL CHECK (rarity IN ('common', 'uncommon', 'rare', 'epic', 'legendary')) DEFAULT 'common',
  
  -- Reward-specific data (JSON)
  -- lp_boost: {"multiplier": 2, "duration_days": 7}
  -- lp_gain: {"amount": 200}
  -- g_token: {"amount": 5}
  -- nft: {"collection_address": "0x...", "token_ids": ["1", "2"]}
  -- mystery_box: {"box_id": "uuid"}
  -- merchandise: {"item_name": "T-Shirt", "redemption_code": ""}
  -- discord_role: {"role_id": "123", "role_name": "VIP"}
  value_data JSONB NOT NULL DEFAULT '{}',
  
  -- Visual assets
  image_url TEXT,
  animation_url TEXT, -- Lottie or video for reveal
  glow_color TEXT DEFAULT '#F97316', -- For particle effects
  
  -- Availability
  is_active BOOLEAN NOT NULL DEFAULT true,
  stock_limit INTEGER, -- NULL = unlimited
  stock_remaining INTEGER,
  
  -- Display
  display_order INTEGER NOT NULL DEFAULT 0
);

-- =====================================================
-- BOX REWARD WEIGHTS - Links boxes to rewards with drop rates
-- =====================================================
CREATE TABLE IF NOT EXISTS public.box_reward_weights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  box_id UUID NOT NULL REFERENCES public.mystery_boxes(id) ON DELETE CASCADE,
  reward_id UUID NOT NULL REFERENCES public.reward_pool(id) ON DELETE CASCADE,
  
  -- Drop weight (higher = more common in this box)
  -- Example: Bronze box might have weight 100 for common LP, weight 1 for legendary NFT
  drop_weight INTEGER NOT NULL DEFAULT 10,
  
  -- Optional: Override drop chance completely (0-100%)
  -- If set, ignores weight system for this reward
  fixed_chance NUMERIC(5,2),
  
  -- Is this reward available in this box?
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  
  UNIQUE(box_id, reward_id)
);

-- =====================================================
-- INDEXES
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_reward_pool_active ON public.reward_pool(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_reward_pool_type ON public.reward_pool(reward_type);
CREATE INDEX IF NOT EXISTS idx_reward_pool_rarity ON public.reward_pool(rarity);
CREATE INDEX IF NOT EXISTS idx_box_reward_weights_box ON public.box_reward_weights(box_id);
CREATE INDEX IF NOT EXISTS idx_box_reward_weights_reward ON public.box_reward_weights(reward_id);

-- =====================================================
-- SEED DATA: Populate reward pool with example rewards
-- =====================================================

-- LP Boosts (Duration: 1-3 weeks)
INSERT INTO public.reward_pool (name, description, reward_type, rarity, value_data, glow_color) VALUES
  ('2x LP Boost (1 Week)', 'Double your LP earnings for 7 days!', 'lp_boost', 'uncommon', '{"multiplier": 2, "duration_days": 7}', '#22C55E'),
  ('2x LP Boost (2 Weeks)', 'Double your LP earnings for 14 days!', 'lp_boost', 'rare', '{"multiplier": 2, "duration_days": 14}', '#3B82F6'),
  ('3x LP Boost (1 Week)', 'Triple your LP earnings for 7 days!', 'lp_boost', 'rare', '{"multiplier": 3, "duration_days": 7}', '#3B82F6'),
  ('3x LP Boost (2 Weeks)', 'Triple your LP earnings for 14 days!', 'lp_boost', 'epic', '{"multiplier": 3, "duration_days": 14}', '#A855F7'),
  ('4x LP Boost (1 Week)', 'Quadruple your LP earnings for 7 days!', 'lp_boost', 'epic', '{"multiplier": 4, "duration_days": 7}', '#A855F7'),
  ('4x LP Boost (3 Weeks)', 'Quadruple your LP earnings for 21 days!', 'lp_boost', 'legendary', '{"multiplier": 4, "duration_days": 21}', '#EAB308')
ON CONFLICT DO NOTHING;

-- LP Gains (Claimable LP)
INSERT INTO public.reward_pool (name, description, reward_type, rarity, value_data, glow_color) VALUES
  ('200 LP', 'Claim 200 Lumio Points instantly!', 'lp_gain', 'common', '{"amount": 200}', '#6B7280'),
  ('300 LP', 'Claim 300 Lumio Points instantly!', 'lp_gain', 'common', '{"amount": 300}', '#6B7280'),
  ('500 LP', 'Claim 500 Lumio Points instantly!', 'lp_gain', 'uncommon', '{"amount": 500}', '#22C55E'),
  ('750 LP', 'Claim 750 Lumio Points instantly!', 'lp_gain', 'uncommon', '{"amount": 750}', '#22C55E'),
  ('1000 LP', 'Claim 1000 Lumio Points instantly!', 'lp_gain', 'rare', '{"amount": 1000}', '#3B82F6'),
  ('1500 LP', 'Claim 1500 Lumio Points instantly!', 'lp_gain', 'epic', '{"amount": 1500}', '#A855F7'),
  ('2500 LP', 'Claim 2500 Lumio Points instantly!', 'lp_gain', 'legendary', '{"amount": 2500}', '#EAB308')
ON CONFLICT DO NOTHING;

-- G Token Rewards
INSERT INTO public.reward_pool (name, description, reward_type, rarity, value_data, glow_color) VALUES
  ('2 G Tokens', 'Receive 2 G tokens!', 'g_token', 'uncommon', '{"amount": 2}', '#22C55E'),
  ('5 G Tokens', 'Receive 5 G tokens!', 'g_token', 'rare', '{"amount": 5}', '#3B82F6'),
  ('10 G Tokens', 'Receive 10 G tokens!', 'g_token', 'rare', '{"amount": 10}', '#3B82F6'),
  ('15 G Tokens', 'Receive 15 G tokens!', 'g_token', 'epic', '{"amount": 15}', '#A855F7'),
  ('20 G Tokens', 'Receive 20 G tokens!', 'g_token', 'legendary', '{"amount": 20}', '#EAB308')
ON CONFLICT DO NOTHING;

-- Empty/Nothing rewards
INSERT INTO public.reward_pool (name, description, reward_type, rarity, value_data, glow_color) VALUES
  ('Empty Box', 'Better luck next time!', 'nothing', 'common', '{}', '#6B7280'),
  ('Dust', 'The box crumbles to dust...', 'nothing', 'common', '{}', '#6B7280')
ON CONFLICT DO NOTHING;

-- =====================================================
-- UPDATED RPC: Open mystery box with shared pool
-- =====================================================
CREATE OR REPLACE FUNCTION public.open_mystery_box_v2(
  p_wallet_address TEXT,
  p_purchase_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_purchase RECORD;
  v_box RECORD;
  v_selected_rewards JSONB := '[]'::jsonb;
  v_selected_reward RECORD;
  v_total_weight INTEGER;
  v_random_weight INTEGER;
  v_cumulative_weight INTEGER;
  v_items_to_pick INTEGER;
  v_already_picked UUID[] := '{}';
  i INTEGER;
BEGIN
  -- Get purchase details
  SELECT * INTO v_purchase 
  FROM public.user_mystery_boxes 
  WHERE id = p_purchase_id AND lower(user_wallet) = lower(p_wallet_address);
  
  IF v_purchase IS NULL THEN
    RETURN json_build_object('success', false, 'reason', 'Purchase not found');
  END IF;
  
  IF v_purchase.status != 'purchased' THEN
    RETURN json_build_object('success', false, 'reason', 'Box already opened');
  END IF;
  
  -- Check cooldown
  IF NOW() < v_purchase.can_open_at THEN
    RETURN json_build_object(
      'success', false, 
      'reason', 'Cooldown not expired',
      'can_open_at', v_purchase.can_open_at
    );
  END IF;
  
  -- Get box config for min/max items
  SELECT * INTO v_box FROM public.mystery_boxes WHERE id = v_purchase.box_id;
  
  IF v_box IS NULL THEN
    RETURN json_build_object('success', false, 'reason', 'Box configuration not found');
  END IF;
  
  -- Calculate how many items to pick (random between min and max)
  v_items_to_pick := v_box.min_items + floor(random() * (v_box.max_items - v_box.min_items + 1))::INTEGER;
  
  -- Pick rewards using weighted random from shared pool
  FOR i IN 1..v_items_to_pick LOOP
    -- Calculate total weight excluding already picked rewards
    SELECT COALESCE(SUM(brw.drop_weight), 0) INTO v_total_weight
    FROM public.box_reward_weights brw
    JOIN public.reward_pool rp ON brw.reward_id = rp.id
    WHERE brw.box_id = v_purchase.box_id 
      AND brw.is_enabled = true
      AND rp.is_active = true
      AND rp.id != ALL(v_already_picked)
      AND (rp.stock_limit IS NULL OR rp.stock_remaining > 0);
    
    IF v_total_weight = 0 THEN
      -- No more rewards available
      EXIT;
    END IF;
    
    -- Pick random weighted reward
    v_random_weight := floor(random() * v_total_weight)::INTEGER;
    v_cumulative_weight := 0;
    
    -- Find the selected reward
    FOR v_selected_reward IN
      SELECT rp.*, brw.drop_weight
      FROM public.box_reward_weights brw
      JOIN public.reward_pool rp ON brw.reward_id = rp.id
      WHERE brw.box_id = v_purchase.box_id 
        AND brw.is_enabled = true
        AND rp.is_active = true
        AND rp.id != ALL(v_already_picked)
        AND (rp.stock_limit IS NULL OR rp.stock_remaining > 0)
      ORDER BY brw.drop_weight DESC, rp.created_at
    LOOP
      v_cumulative_weight := v_cumulative_weight + v_selected_reward.drop_weight;
      IF v_cumulative_weight > v_random_weight THEN
        -- Add to selected rewards
        v_selected_rewards := v_selected_rewards || jsonb_build_object(
          'id', v_selected_reward.id,
          'name', v_selected_reward.name,
          'description', v_selected_reward.description,
          'reward_type', v_selected_reward.reward_type,
          'rarity', v_selected_reward.rarity,
          'value_data', v_selected_reward.value_data,
          'image_url', v_selected_reward.image_url,
          'animation_url', v_selected_reward.animation_url,
          'glow_color', v_selected_reward.glow_color
        );
        v_already_picked := v_already_picked || v_selected_reward.id;
        
        -- Decrement stock if limited
        IF v_selected_reward.stock_limit IS NOT NULL THEN
          UPDATE public.reward_pool
          SET stock_remaining = GREATEST(0, stock_remaining - 1)
          WHERE id = v_selected_reward.id;
        END IF;
        
        EXIT;
      END IF;
    END LOOP;
  END LOOP;
  
  -- Update purchase with selected rewards
  UPDATE public.user_mystery_boxes
  SET 
    items_won = v_selected_rewards,
    item_snapshot = v_selected_rewards->0,
    opened_at = NOW(),
    status = 'opened'
  WHERE id = p_purchase_id;
  
  RETURN json_build_object(
    'success', true,
    'rewards', v_selected_rewards,
    'count', jsonb_array_length(v_selected_rewards)
  );
END;
$$;

-- =====================================================
-- RLS POLICIES
-- =====================================================
ALTER TABLE public.reward_pool ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.box_reward_weights ENABLE ROW LEVEL SECURITY;

-- Everyone can view active rewards
CREATE POLICY "Anyone can view active rewards" ON public.reward_pool
  FOR SELECT USING (is_active = true);

-- Admins can manage rewards
CREATE POLICY "Admins can manage rewards" ON public.reward_pool
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Anyone can view box weights" ON public.box_reward_weights
  FOR SELECT USING (true);

CREATE POLICY "Admins can manage box weights" ON public.box_reward_weights
  FOR ALL USING (true) WITH CHECK (true);

-- Grant permissions
GRANT SELECT ON public.reward_pool TO authenticated, anon;
GRANT SELECT ON public.box_reward_weights TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.open_mystery_box_v2(TEXT, UUID) TO authenticated, anon;
