-- =====================================================
-- MYSTERY BOX CONSOLATION PRIZE
-- If user wins "nothing" type rewards, convert them to 50 LP
-- This ensures users always get something for their purchase
-- =====================================================

-- Add a consolation LP reward to the pool if it doesn't exist
INSERT INTO public.reward_pool (name, description, reward_type, rarity, value_data, glow_color)
SELECT '50 LP (Consolation)', 'A small consolation prize', 'lp_gain', 'common', '{"amount": 50}'::jsonb, '#F97316'
WHERE NOT EXISTS (
  SELECT 1 FROM public.reward_pool WHERE name = '50 LP (Consolation)'
);

-- Update the open_mystery_box_v2 function to replace "nothing" rewards with consolation LP
CREATE OR REPLACE FUNCTION public.open_mystery_box_v2(
  p_wallet_address TEXT,
  p_purchase_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_purchase RECORD;
  v_box RECORD;
  v_selected_rewards JSONB := '[]'::jsonb;
  v_final_rewards JSONB := '[]'::jsonb;
  v_selected_reward RECORD;
  v_consolation_reward RECORD;
  v_total_weight INTEGER;
  v_random_weight INTEGER;
  v_cumulative_weight INTEGER;
  v_items_to_pick INTEGER;
  v_already_picked UUID[] := '{}';
  v_min_items INTEGER;
  v_max_items INTEGER;
  v_reward JSONB;
  v_has_real_reward BOOLEAN := false;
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
  
  -- Get box config
  SELECT * INTO v_box FROM public.mystery_boxes WHERE id = v_purchase.box_id;
  
  IF v_box IS NULL THEN
    RETURN json_build_object('success', false, 'reason', 'Box configuration not found');
  END IF;
  
  -- Use COALESCE for min/max items with sensible defaults
  v_min_items := COALESCE((v_box.min_items)::integer, 1);
  v_max_items := COALESCE((v_box.max_items)::integer, 1);
  
  -- Calculate how many items to pick (random between min and max)
  v_items_to_pick := v_min_items + floor(random() * (v_max_items - v_min_items + 1))::INTEGER;
  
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
      -- No more rewards available, exit loop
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
          'item_type', v_selected_reward.reward_type, -- For backwards compat
          'rarity', v_selected_reward.rarity,
          'value_data', v_selected_reward.value_data,
          'image_url', v_selected_reward.image_url,
          'animation_url', v_selected_reward.animation_url,
          'glow_color', v_selected_reward.glow_color
        );
        v_already_picked := v_already_picked || v_selected_reward.id;
        
        -- Track if we have at least one real reward
        IF v_selected_reward.reward_type != 'nothing' THEN
          v_has_real_reward := true;
        END IF;
        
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
  
  -- CONSOLATION PRIZE LOGIC
  -- If ALL rewards are "nothing" type, replace with consolation 50 LP
  -- This ensures users always get something for their purchase
  v_has_real_reward := false;
  FOR v_reward IN SELECT * FROM jsonb_array_elements(v_selected_rewards)
  LOOP
    IF (v_reward->>'reward_type') IS DISTINCT FROM 'nothing' THEN
      v_has_real_reward := true;
      EXIT;
    END IF;
  END LOOP;
  
  IF NOT v_has_real_reward AND jsonb_array_length(v_selected_rewards) > 0 THEN
    -- Get consolation reward
    SELECT * INTO v_consolation_reward 
    FROM public.reward_pool 
    WHERE name = '50 LP (Consolation)' AND is_active = true
    LIMIT 1;
    
    IF v_consolation_reward IS NOT NULL THEN
      -- Replace first "nothing" reward with consolation prize
      v_final_rewards := jsonb_build_array(
        jsonb_build_object(
          'id', v_consolation_reward.id,
          'name', v_consolation_reward.name,
          'description', 'A small consolation prize',
          'reward_type', 'lp_gain',
          'item_type', 'lp_gain',
          'rarity', 'common',
          'value_data', '{"amount": 50}'::jsonb,
          'image_url', v_consolation_reward.image_url,
          'animation_url', v_consolation_reward.animation_url,
          'glow_color', '#F97316',
          'is_consolation', true
        )
      );
      v_selected_rewards := v_final_rewards;
    END IF;
  END IF;
  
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
    'items', v_selected_rewards,
    'count', jsonb_array_length(v_selected_rewards)
  );
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.open_mystery_box_v2(TEXT, UUID) TO authenticated, anon;
