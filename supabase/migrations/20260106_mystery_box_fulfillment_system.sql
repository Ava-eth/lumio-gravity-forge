-- =====================================================
-- MYSTERY BOX REWARD FULFILLMENT SYSTEM
-- Auto-credits LP rewards, queues G tokens/NFTs for admin
-- =====================================================

-- Table to track rewards pending admin fulfillment
CREATE TABLE IF NOT EXISTS public.mystery_box_fulfillment_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- User info
  user_wallet TEXT NOT NULL,
  purchase_id UUID NOT NULL REFERENCES public.user_mystery_boxes(id),
  
  -- Reward info
  reward_id UUID,
  reward_name TEXT NOT NULL,
  reward_type TEXT NOT NULL, -- g_token, nft, merchandise
  value_data JSONB NOT NULL DEFAULT '{}',
  
  -- Fulfillment status
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
  fulfilled_by TEXT, -- Admin wallet
  fulfilled_at TIMESTAMPTZ,
  fulfillment_notes TEXT,
  transaction_hash TEXT -- For on-chain transfers
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_fulfillment_queue_status ON public.mystery_box_fulfillment_queue(status);
CREATE INDEX IF NOT EXISTS idx_fulfillment_queue_wallet ON public.mystery_box_fulfillment_queue(lower(user_wallet));
CREATE INDEX IF NOT EXISTS idx_fulfillment_queue_type ON public.mystery_box_fulfillment_queue(reward_type);

-- =====================================================
-- ENHANCED CLAIM FUNCTION - Auto-credit LP, queue others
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
  v_lp_credited INTEGER := 0;
  v_pending_rewards JSONB := '[]'::jsonb;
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
    v_item_type := COALESCE(v_item->>'item_type', v_item->>'reward_type', 'nothing');
    v_value_data := COALESCE(v_item->'value_data', '{}'::jsonb);
    
    -- Handle LP Boost - auto-apply
    IF v_item_type = 'lp_boost' THEN
      v_boost_expires := NOW() + ((COALESCE(v_value_data->>'duration_days', '7'))::INTEGER || ' days')::INTERVAL;
      
      INSERT INTO public.user_lp_boosts (
        user_wallet,
        multiplier,
        expires_at,
        source_purchase_id
      ) VALUES (
        lower(p_wallet_address),
        COALESCE((v_value_data->>'multiplier')::INTEGER, 2),
        v_boost_expires,
        p_purchase_id
      );
      
      v_claimed_items := v_claimed_items || jsonb_build_object(
        'name', v_item->>'name',
        'type', 'lp_boost',
        'status', 'applied',
        'expires_at', v_boost_expires
      );
      
    -- Handle LP Gain - AUTO CREDIT IMMEDIATELY
    ELSIF v_item_type = 'lp_gain' THEN
      -- Credit LP to user balance
      INSERT INTO public.lp_transactions (
        user_wallet,
        amount,
        transaction_type,
        description,
        metadata
      ) VALUES (
        lower(p_wallet_address),
        COALESCE((v_value_data->>'amount')::INTEGER, 50),
        'mystery_box_reward',
        'Mystery Box Reward: ' || COALESCE(v_item->>'name', 'LP Reward'),
        jsonb_build_object('purchase_id', p_purchase_id, 'reward_name', v_item->>'name')
      );
      
      v_lp_credited := v_lp_credited + COALESCE((v_value_data->>'amount')::INTEGER, 50);
      
      v_claimed_items := v_claimed_items || jsonb_build_object(
        'name', v_item->>'name',
        'type', 'lp_gain',
        'amount', COALESCE((v_value_data->>'amount')::INTEGER, 50),
        'status', 'credited'
      );
      
    -- Handle G Tokens - Queue for admin fulfillment
    ELSIF v_item_type = 'g_token' THEN
      INSERT INTO public.mystery_box_fulfillment_queue (
        user_wallet,
        purchase_id,
        reward_id,
        reward_name,
        reward_type,
        value_data
      ) VALUES (
        lower(p_wallet_address),
        p_purchase_id,
        (v_item->>'id')::UUID,
        COALESCE(v_item->>'name', 'G Token Reward'),
        'g_token',
        v_value_data
      );
      
      v_pending_rewards := v_pending_rewards || jsonb_build_object(
        'name', v_item->>'name',
        'type', 'g_token',
        'amount', v_value_data->>'amount',
        'status', 'pending_fulfillment'
      );
      
    -- Handle NFT - Queue for admin fulfillment
    ELSIF v_item_type = 'nft' THEN
      INSERT INTO public.mystery_box_fulfillment_queue (
        user_wallet,
        purchase_id,
        reward_id,
        reward_name,
        reward_type,
        value_data
      ) VALUES (
        lower(p_wallet_address),
        p_purchase_id,
        (v_item->>'id')::UUID,
        COALESCE(v_item->>'name', 'NFT Reward'),
        'nft',
        v_value_data
      );
      
      v_pending_rewards := v_pending_rewards || jsonb_build_object(
        'name', v_item->>'name',
        'type', 'nft',
        'status', 'pending_fulfillment'
      );
      
    -- Handle Mystery Box reward - give another box
    ELSIF v_item_type = 'mystery_box' THEN
      -- Check if box_id is specified
      IF v_value_data ? 'box_id' THEN
        -- Give user a free mystery box
        INSERT INTO public.user_mystery_boxes (
          user_wallet,
          box_id,
          status,
          can_open_at
        ) VALUES (
          lower(p_wallet_address),
          (v_value_data->>'box_id')::UUID,
          'purchased',
          NOW() -- Can open immediately
        );
        
        v_claimed_items := v_claimed_items || jsonb_build_object(
          'name', v_item->>'name',
          'type', 'mystery_box',
          'status', 'granted'
        );
      ELSE
        -- Default: give a random basic box
        INSERT INTO public.user_mystery_boxes (
          user_wallet,
          box_id,
          status,
          can_open_at
        )
        SELECT 
          lower(p_wallet_address),
          id,
          'purchased',
          NOW()
        FROM public.mystery_boxes
        WHERE is_active = true
        ORDER BY lp_cost ASC
        LIMIT 1;
        
        v_claimed_items := v_claimed_items || jsonb_build_object(
          'name', 'Free Mystery Box',
          'type', 'mystery_box',
          'status', 'granted'
        );
      END IF;
      
    -- Handle Merchandise - Queue for admin
    ELSIF v_item_type = 'merchandise' THEN
      INSERT INTO public.mystery_box_fulfillment_queue (
        user_wallet,
        purchase_id,
        reward_id,
        reward_name,
        reward_type,
        value_data
      ) VALUES (
        lower(p_wallet_address),
        p_purchase_id,
        (v_item->>'id')::UUID,
        COALESCE(v_item->>'name', 'Merchandise'),
        'merchandise',
        v_value_data
      );
      
      v_pending_rewards := v_pending_rewards || jsonb_build_object(
        'name', v_item->>'name',
        'type', 'merchandise',
        'status', 'pending_fulfillment'
      );
      
    -- Handle "nothing" type - skip
    ELSIF v_item_type = 'nothing' THEN
      v_claimed_items := v_claimed_items || jsonb_build_object(
        'name', v_item->>'name',
        'type', 'nothing',
        'status', 'acknowledged'
      );
    END IF;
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
    'pending_rewards', v_pending_rewards,
    'lp_credited', v_lp_credited,
    'item_name', v_purchase.items_won->0->>'name',
    'message', CASE 
      WHEN jsonb_array_length(v_pending_rewards) > 0 
      THEN 'Rewards claimed! Some items require admin fulfillment.'
      ELSE 'All rewards claimed successfully!'
    END
  );
END;
$$;

-- =====================================================
-- ADMIN: Fulfill pending reward
-- =====================================================
CREATE OR REPLACE FUNCTION public.fulfill_mystery_box_reward(
  p_admin_wallet TEXT,
  p_fulfillment_id UUID,
  p_transaction_hash TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_fulfillment RECORD;
BEGIN
  -- Get fulfillment record
  SELECT * INTO v_fulfillment
  FROM public.mystery_box_fulfillment_queue
  WHERE id = p_fulfillment_id;
  
  IF v_fulfillment IS NULL THEN
    RETURN json_build_object('success', false, 'reason', 'Fulfillment record not found');
  END IF;
  
  IF v_fulfillment.status != 'pending' THEN
    RETURN json_build_object('success', false, 'reason', 'Reward already processed');
  END IF;
  
  -- Mark as fulfilled
  UPDATE public.mystery_box_fulfillment_queue
  SET 
    status = 'completed',
    fulfilled_by = lower(p_admin_wallet),
    fulfilled_at = NOW(),
    transaction_hash = p_transaction_hash,
    fulfillment_notes = p_notes,
    updated_at = NOW()
  WHERE id = p_fulfillment_id;
  
  RETURN json_build_object(
    'success', true,
    'message', 'Reward fulfilled successfully',
    'user_wallet', v_fulfillment.user_wallet,
    'reward_name', v_fulfillment.reward_name
  );
END;
$$;

-- RLS Policies
ALTER TABLE public.mystery_box_fulfillment_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view fulfillment queue" ON public.mystery_box_fulfillment_queue
  FOR SELECT USING (true);

CREATE POLICY "System can manage fulfillment queue" ON public.mystery_box_fulfillment_queue
  FOR ALL USING (true) WITH CHECK (true);

-- Grant permissions
GRANT SELECT, INSERT, UPDATE ON public.mystery_box_fulfillment_queue TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.claim_mystery_box_reward(TEXT, UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.fulfill_mystery_box_reward(TEXT, UUID, TEXT, TEXT) TO authenticated, anon;
