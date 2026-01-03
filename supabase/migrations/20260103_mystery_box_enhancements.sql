-- =====================================================
-- MYSTERY BOX ENHANCEMENTS
-- Multi-item rewards, LP boost duration, updated pricing
-- =====================================================

-- Add min/max items per box (cheaper boxes = 1 item, expensive = 1-2)
ALTER TABLE public.mystery_boxes 
ADD COLUMN IF NOT EXISTS min_items INTEGER NOT NULL DEFAULT 1,
ADD COLUMN IF NOT EXISTS max_items INTEGER NOT NULL DEFAULT 1,
ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS box_image_url TEXT;

-- Add LP boost specific fields to item value_data schema documentation
COMMENT ON COLUMN public.mystery_box_items.value_data IS 'JSON data for item. Examples:
- lp_boost: {"multiplier": 2, "duration_days": 7} (2x boost for 7 days, max 21 days)
- g_token: {"amount": 5} (5 G tokens)
- lp_gain: {"amount": 200} (200 LP)
- nft: {"collection_address": "0x...", "token_id": "1"}
- mystery_box: {"box_id": "uuid"} (another mystery box - usually cheaper tier)
- nothing: null';

-- Add index for display_order
CREATE INDEX IF NOT EXISTS idx_mystery_boxes_display_order ON public.mystery_boxes(display_order);

-- Update existing boxes with new pricing and item counts
-- Delete old seed data first
DELETE FROM public.mystery_boxes WHERE name IN ('Twilight', 'Aurora', 'Luminescence', 'Prismatic', 'Celestial', 'Radiant');

-- Insert new 6 boxes with specified pricing: 300, 400, 500, 700, 1000, 2200
INSERT INTO public.mystery_boxes (name, description, lp_cost, theme_color, priority, display_order, min_items, max_items, is_active) VALUES
  ('Bronze Box', 'Starter mystery box with common rewards', 300, '#CD7F32', 10, 1, 1, 1, true),
  ('Silver Box', 'Better odds for uncommon rewards', 400, '#C0C0C0', 20, 2, 1, 1, true),
  ('Gold Box', 'Good chance for rare rewards', 500, '#FFD700', 30, 3, 1, 1, true),
  ('Platinum Box', 'High chance for rare and epic rewards', 700, '#E5E4E2', 40, 4, 1, 2, true),
  ('Diamond Box', 'Excellent odds for epic and legendary rewards', 1000, '#B9F2FF', 50, 5, 1, 2, true),
  ('Legendary Box', 'Best odds for legendary rewards with 2 guaranteed items', 2200, '#FF6B00', 60, 6, 2, 2, true)
ON CONFLICT (name) DO UPDATE SET
  description = EXCLUDED.description,
  lp_cost = EXCLUDED.lp_cost,
  theme_color = EXCLUDED.theme_color,
  priority = EXCLUDED.priority,
  display_order = EXCLUDED.display_order,
  min_items = EXCLUDED.min_items,
  max_items = EXCLUDED.max_items;

-- Create user_lp_boosts table to track active LP boosts
CREATE TABLE IF NOT EXISTS public.user_lp_boosts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_wallet TEXT NOT NULL,
  multiplier INTEGER NOT NULL CHECK (multiplier IN (2, 3, 4)),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  source_purchase_id UUID REFERENCES public.user_mystery_boxes(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS idx_user_lp_boosts_wallet ON public.user_lp_boosts(user_wallet);
CREATE INDEX IF NOT EXISTS idx_user_lp_boosts_active ON public.user_lp_boosts(is_active, expires_at) WHERE is_active = true;

-- Update user_mystery_boxes to support multiple items
ALTER TABLE public.user_mystery_boxes
ADD COLUMN IF NOT EXISTS items_won JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS can_open_at TIMESTAMPTZ;

-- Populate can_open_at from purchased_at + cooldown
UPDATE public.user_mystery_boxes 
SET can_open_at = purchased_at + (cooldown_minutes || ' minutes')::INTERVAL
WHERE can_open_at IS NULL;

-- Make item_snapshot nullable (we'll use items_won instead for multi-item)
ALTER TABLE public.user_mystery_boxes 
ADD COLUMN IF NOT EXISTS item_snapshot JSONB;

-- =====================================================
-- ENHANCED RPC: Purchase mystery box with LP API integration
-- =====================================================
CREATE OR REPLACE FUNCTION public.purchase_mystery_box(
  p_wallet_address TEXT,
  p_box_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_purchase_id UUID;
  v_box RECORD;
  v_cooldown INTEGER;
  v_can_open_at TIMESTAMPTZ;
BEGIN
  -- Get box details
  SELECT * INTO v_box FROM public.mystery_boxes WHERE id = p_box_id AND is_active = true;
  
  IF v_box IS NULL THEN
    RETURN json_build_object('success', false, 'reason', 'Box not available');
  END IF;
  
  -- Check stock
  IF v_box.stock_limit IS NOT NULL AND (v_box.stock_remaining IS NULL OR v_box.stock_remaining <= 0) THEN
    RETURN json_build_object('success', false, 'reason', 'Box out of stock');
  END IF;
  
  -- Cooldown: 5 minutes for cheap boxes, up to 15 for expensive
  v_cooldown := CASE 
    WHEN v_box.lp_cost <= 400 THEN 5
    WHEN v_box.lp_cost <= 700 THEN 10
    ELSE 15
  END;
  
  v_can_open_at := NOW() + (v_cooldown || ' minutes')::INTERVAL;
  
  -- Create purchase record
  -- Note: LP deduction must be done by frontend via bot API BEFORE calling this
  INSERT INTO public.user_mystery_boxes (
    user_wallet, 
    box_id, 
    lp_cost, 
    status, 
    cooldown_minutes,
    can_open_at,
    items_won
  )
  VALUES (
    lower(p_wallet_address), 
    p_box_id, 
    v_box.lp_cost, 
    'purchased', 
    v_cooldown,
    v_can_open_at,
    '[]'::jsonb
  )
  RETURNING id INTO v_purchase_id;
  
  -- Update stock if limited
  IF v_box.stock_limit IS NOT NULL THEN
    UPDATE public.mystery_boxes
    SET stock_remaining = GREATEST(0, COALESCE(stock_remaining, stock_limit) - 1)
    WHERE id = p_box_id;
  END IF;
  
  RETURN json_build_object(
    'success', true,
    'message', 'Mystery box purchased! Wait ' || v_cooldown || ' minutes to open.',
    'purchase_id', v_purchase_id,
    'cooldown_minutes', v_cooldown,
    'can_open_at', v_can_open_at,
    'lp_cost', v_box.lp_cost
  );
END;
$$;

-- =====================================================
-- ENHANCED RPC: Open mystery box with multi-item support
-- =====================================================
CREATE OR REPLACE FUNCTION public.open_mystery_box(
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
  v_selected_items JSONB := '[]'::jsonb;
  v_selected_item RECORD;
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
  
  -- Pick items using weighted random
  FOR i IN 1..v_items_to_pick LOOP
    -- Calculate total weight excluding already picked items
    SELECT COALESCE(SUM(drop_weight), 0) INTO v_total_weight
    FROM public.mystery_box_items
    WHERE box_id = v_purchase.box_id 
      AND is_active = true
      AND id != ALL(v_already_picked);
    
    IF v_total_weight = 0 THEN
      -- No more items available
      EXIT;
    END IF;
    
    -- Pick random weighted item
    v_random_weight := floor(random() * v_total_weight)::INTEGER;
    v_cumulative_weight := 0;
    
    -- Find the selected item
    FOR v_selected_item IN
      SELECT * FROM public.mystery_box_items
      WHERE box_id = v_purchase.box_id 
        AND is_active = true
        AND id != ALL(v_already_picked)
      ORDER BY drop_weight DESC, created_at
    LOOP
      v_cumulative_weight := v_cumulative_weight + v_selected_item.drop_weight;
      IF v_cumulative_weight > v_random_weight THEN
        -- Add to selected items
        v_selected_items := v_selected_items || jsonb_build_object(
          'id', v_selected_item.id,
          'name', v_selected_item.name,
          'description', v_selected_item.description,
          'item_type', v_selected_item.item_type,
          'rarity', v_selected_item.rarity,
          'value_data', v_selected_item.value_data,
          'image_url', v_selected_item.image_url
        );
        v_already_picked := v_already_picked || v_selected_item.id;
        EXIT;
      END IF;
    END LOOP;
  END LOOP;
  
  -- Update purchase with selected items
  UPDATE public.user_mystery_boxes
  SET 
    items_won = v_selected_items,
    item_snapshot = v_selected_items->0, -- Keep first item for backward compatibility
    item_id = (v_selected_items->0->>'id')::UUID,
    opened_at = NOW(),
    status = 'opened'
  WHERE id = p_purchase_id;
  
  RETURN json_build_object(
    'success', true,
    'items', v_selected_items,
    'item', v_selected_items->0 -- Backward compatibility
  );
END;
$$;

-- =====================================================
-- ENHANCED RPC: Claim mystery box rewards
-- =====================================================
CREATE OR REPLACE FUNCTION public.claim_mystery_box_reward(
  p_wallet_address TEXT,
  p_purchase_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_purchase RECORD;
  v_item JSONB;
  v_item_type TEXT;
  v_value_data JSONB;
  v_boost_expires TIMESTAMPTZ;
  v_claimed_items JSONB := '[]'::jsonb;
BEGIN
  -- Get purchase details
  SELECT * INTO v_purchase 
  FROM public.user_mystery_boxes 
  WHERE id = p_purchase_id AND lower(user_wallet) = lower(p_wallet_address);
  
  IF v_purchase IS NULL THEN
    RETURN json_build_object('success', false, 'reason', 'Purchase not found');
  END IF;
  
  IF v_purchase.status != 'opened' THEN
    RETURN json_build_object('success', false, 'reason', 'Reward already claimed or box not opened');
  END IF;
  
  -- Process each won item
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_purchase.items_won)
  LOOP
    v_item_type := v_item->>'item_type';
    v_value_data := v_item->'value_data';
    
    -- Handle LP Boost
    IF v_item_type = 'lp_boost' THEN
      v_boost_expires := NOW() + ((v_value_data->>'duration_days')::INTEGER || ' days')::INTERVAL;
      
      INSERT INTO public.user_lp_boosts (
        user_wallet,
        multiplier,
        expires_at,
        source_purchase_id
      ) VALUES (
        lower(p_wallet_address),
        (v_value_data->>'multiplier')::INTEGER,
        v_boost_expires,
        p_purchase_id
      );
    END IF;
    
    -- Other reward types (lp_gain, g_token, nft, mystery_box) 
    -- will be processed by the frontend/backend after this call
    
    v_claimed_items := v_claimed_items || v_item;
  END LOOP;
  
  -- Mark as claimed
  UPDATE public.user_mystery_boxes
  SET 
    claimed_at = NOW(),
    status = 'claimed'
  WHERE id = p_purchase_id;
  
  RETURN json_build_object(
    'success', true,
    'items_claimed', v_claimed_items,
    'item_name', v_purchase.items_won->0->>'name', -- Backward compatibility
    'message', 'Rewards claimed successfully!'
  );
END;
$$;

-- =====================================================
-- RPC: Get active LP boost for user
-- =====================================================
CREATE OR REPLACE FUNCTION public.get_active_lp_boost(p_wallet_address TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_boost RECORD;
BEGIN
  -- Get the highest active boost
  SELECT * INTO v_boost
  FROM public.user_lp_boosts
  WHERE lower(user_wallet) = lower(p_wallet_address)
    AND is_active = true
    AND expires_at > NOW()
  ORDER BY multiplier DESC
  LIMIT 1;
  
  IF v_boost IS NULL THEN
    RETURN json_build_object(
      'has_boost', false,
      'multiplier', 1
    );
  END IF;
  
  RETURN json_build_object(
    'has_boost', true,
    'multiplier', v_boost.multiplier,
    'expires_at', v_boost.expires_at,
    'days_remaining', EXTRACT(DAY FROM (v_boost.expires_at - NOW()))::INTEGER
  );
END;
$$;

-- Enable RLS
ALTER TABLE public.user_lp_boosts ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_lp_boosts
CREATE POLICY "Users can view own LP boosts" ON public.user_lp_boosts
  FOR SELECT USING (true);

CREATE POLICY "System can manage LP boosts" ON public.user_lp_boosts
  FOR ALL USING (true) WITH CHECK (true);

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.purchase_mystery_box(TEXT, UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.open_mystery_box(TEXT, UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.claim_mystery_box_reward(TEXT, UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_active_lp_boost(TEXT) TO authenticated, anon;
