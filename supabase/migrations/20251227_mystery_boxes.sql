-- Mystery Box System for Rewards Page
-- Boxes named after cool shades of light with configurable items and rarities

-- =====================================================
-- MYSTERY BOXES (6 types named after light shades)
-- =====================================================
CREATE TABLE IF NOT EXISTS mystery_boxes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE, -- e.g., "Twilight", "Aurora", "Luminescence", etc.
  description TEXT,
  box_image_url TEXT NOT NULL, -- Question mark box image
  lp_cost INTEGER NOT NULL CHECK (lp_cost > 0),
  cooldown_minutes INTEGER NOT NULL DEFAULT 5, -- Cooldown before opening
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- MYSTERY BOX ITEMS (What can be inside boxes)
-- =====================================================
CREATE TABLE IF NOT EXISTS mystery_box_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  box_id UUID NOT NULL REFERENCES mystery_boxes(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  item_description TEXT,
  item_image_url TEXT NOT NULL, -- PNG image for this item
  item_type TEXT NOT NULL CHECK (item_type IN (
    'lp_gain',        -- Get more LP
    'lp_loss',        -- Lose LP (nothing/less)
    'g_token',        -- G token reward
    'merchandise',    -- Physical merch
    'nft',            -- NFT reward
    'game_skin',      -- Free game skin
    'discord_role',   -- Discord role
    'mystery_box',    -- Another mystery box (loops)
    'nothing'         -- Nothing at all
  )),
  item_value JSONB DEFAULT '{}', -- Flexible value storage
  -- Examples:
  -- lp_gain: {"amount": 100}
  -- g_token: {"amount": 50}
  -- nft: {"collection_address": "0x...", "token_id": 123}
  -- discord_role: {"role_id": "...", "role_name": "..."}
  -- mystery_box: {"box_id": "uuid"}
  rarity TEXT NOT NULL CHECK (rarity IN ('common', 'uncommon', 'rare', 'epic', 'legendary')),
  drop_weight INTEGER NOT NULL DEFAULT 100, -- Higher = more likely to drop
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_mystery_box_items_box ON mystery_box_items(box_id);
CREATE INDEX idx_mystery_box_items_active ON mystery_box_items(box_id, is_active);

-- =====================================================
-- USER MYSTERY BOX PURCHASES
-- =====================================================
CREATE TABLE IF NOT EXISTS user_mystery_boxes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_wallet TEXT NOT NULL,
  box_id UUID NOT NULL REFERENCES mystery_boxes(id) ON DELETE CASCADE,
  purchased_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  can_open_at TIMESTAMP WITH TIME ZONE NOT NULL, -- Purchase time + cooldown
  opened_at TIMESTAMP WITH TIME ZONE, -- NULL if not opened yet
  claimed_at TIMESTAMP WITH TIME ZONE, -- NULL if not claimed yet
  
  -- What they got (filled after opening)
  item_id UUID REFERENCES mystery_box_items(id) ON DELETE SET NULL,
  item_snapshot JSONB, -- Snapshot of item data at time of opening
  
  -- Status tracking
  status TEXT NOT NULL DEFAULT 'purchased' CHECK (status IN (
    'purchased',  -- Just bought, waiting to open
    'opened',     -- Opened and revealed, waiting to claim
    'claimed',    -- Reward claimed
    'expired'     -- Didn't claim in time (optional)
  ))
);

CREATE INDEX idx_user_mystery_boxes_wallet ON user_mystery_boxes(user_wallet);
CREATE INDEX idx_user_mystery_boxes_status ON user_mystery_boxes(user_wallet, status);

-- =====================================================
-- FUNCTIONS
-- =====================================================

-- Purchase a mystery box
CREATE OR REPLACE FUNCTION purchase_mystery_box(
  p_wallet_address TEXT,
  p_box_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_box mystery_boxes%ROWTYPE;
  v_purchase_id UUID;
  v_can_open_at TIMESTAMP WITH TIME ZONE;
BEGIN
  -- Get box details
  SELECT * INTO v_box FROM mystery_boxes WHERE id = p_box_id AND is_active = true;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'Mystery box not found or inactive');
  END IF;
  
  -- Calculate when they can open it
  v_can_open_at := NOW() + (v_box.cooldown_minutes || ' minutes')::interval;
  
  -- Record purchase
  INSERT INTO user_mystery_boxes (user_wallet, box_id, can_open_at, status)
  VALUES (LOWER(p_wallet_address), p_box_id, v_can_open_at, 'purchased')
  RETURNING id INTO v_purchase_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'purchase_id', v_purchase_id,
    'box_name', v_box.name,
    'lp_cost', v_box.lp_cost,
    'can_open_at', v_can_open_at,
    'message', 'Mystery box purchased! Wait ' || v_box.cooldown_minutes || ' minutes to open.'
  );
END;
$$;

-- Open a mystery box (reveal contents)
CREATE OR REPLACE FUNCTION open_mystery_box(
  p_wallet_address TEXT,
  p_purchase_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_purchase user_mystery_boxes%ROWTYPE;
  v_box mystery_boxes%ROWTYPE;
  v_total_weight INTEGER;
  v_random_weight INTEGER;
  v_current_weight INTEGER := 0;
  v_selected_item mystery_box_items%ROWTYPE;
BEGIN
  -- Get purchase
  SELECT * INTO v_purchase 
  FROM user_mystery_boxes 
  WHERE id = p_purchase_id 
  AND LOWER(user_wallet) = LOWER(p_wallet_address)
  AND status = 'purchased';
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'Purchase not found or already opened');
  END IF;
  
  -- Check cooldown
  IF v_purchase.can_open_at > NOW() THEN
    RETURN jsonb_build_object(
      'success', false, 
      'reason', 'Cooldown active',
      'can_open_at', v_purchase.can_open_at,
      'seconds_remaining', EXTRACT(EPOCH FROM (v_purchase.can_open_at - NOW()))
    );
  END IF;
  
  -- Get box
  SELECT * INTO v_box FROM mystery_boxes WHERE id = v_purchase.box_id;
  
  -- Calculate total weight of all active items
  SELECT SUM(drop_weight) INTO v_total_weight
  FROM mystery_box_items
  WHERE box_id = v_purchase.box_id AND is_active = true;
  
  IF v_total_weight IS NULL OR v_total_weight = 0 THEN
    RETURN jsonb_build_object('success', false, 'reason', 'No items configured for this box');
  END IF;
  
  -- Generate random number
  v_random_weight := floor(random() * v_total_weight)::INTEGER;
  
  -- Select item based on weighted random
  FOR v_selected_item IN 
    SELECT * FROM mystery_box_items 
    WHERE box_id = v_purchase.box_id AND is_active = true
    ORDER BY display_order, id
  LOOP
    v_current_weight := v_current_weight + v_selected_item.drop_weight;
    IF v_current_weight > v_random_weight THEN
      EXIT;
    END IF;
  END LOOP;
  
  -- Update purchase with result
  UPDATE user_mystery_boxes
  SET 
    opened_at = NOW(),
    status = 'opened',
    item_id = v_selected_item.id,
    item_snapshot = jsonb_build_object(
      'item_name', v_selected_item.item_name,
      'item_description', v_selected_item.item_description,
      'item_image_url', v_selected_item.item_image_url,
      'item_type', v_selected_item.item_type,
      'item_value', v_selected_item.item_value,
      'rarity', v_selected_item.rarity
    )
  WHERE id = p_purchase_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'item', jsonb_build_object(
      'name', v_selected_item.item_name,
      'description', v_selected_item.item_description,
      'image_url', v_selected_item.item_image_url,
      'type', v_selected_item.item_type,
      'value', v_selected_item.item_value,
      'rarity', v_selected_item.rarity
    ),
    'message', 'Mystery box opened!'
  );
END;
$$;

-- Claim mystery box reward
CREATE OR REPLACE FUNCTION claim_mystery_box_reward(
  p_wallet_address TEXT,
  p_purchase_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_purchase user_mystery_boxes%ROWTYPE;
  v_item_data JSONB;
BEGIN
  -- Get purchase
  SELECT * INTO v_purchase 
  FROM user_mystery_boxes 
  WHERE id = p_purchase_id 
  AND LOWER(user_wallet) = LOWER(p_wallet_address)
  AND status = 'opened';
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'Purchase not found or not ready to claim');
  END IF;
  
  v_item_data := v_purchase.item_snapshot;
  
  -- Update status
  UPDATE user_mystery_boxes
  SET status = 'claimed', claimed_at = NOW()
  WHERE id = p_purchase_id;
  
  -- Return item info for client to process (LP rewards, etc.)
  RETURN jsonb_build_object(
    'success', true,
    'item_type', v_item_data->>'item_type',
    'item_value', v_item_data->'item_value',
    'item_name', v_item_data->>'item_name',
    'message', 'Reward claimed!'
  );
END;
$$;

-- =====================================================
-- ROW LEVEL SECURITY
-- =====================================================
ALTER TABLE mystery_boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE mystery_box_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_mystery_boxes ENABLE ROW LEVEL SECURITY;

-- Anyone can view active mystery boxes
CREATE POLICY "Anyone can view active mystery boxes" ON mystery_boxes
  FOR SELECT USING (is_active = true);

-- Anyone can view active items
CREATE POLICY "Anyone can view active box items" ON mystery_box_items
  FOR SELECT USING (is_active = true);

-- Users can view their own purchases
CREATE POLICY "Users can view their own mystery box purchases" ON user_mystery_boxes
  FOR SELECT USING (LOWER(user_wallet) = LOWER(current_setting('request.jwt.claim.sub', true)));

-- Admin policies (for admin panel)
CREATE POLICY "Admins can manage mystery boxes" ON mystery_boxes
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE LOWER(wallet_address) = LOWER(current_setting('request.jwt.claim.sub', true))
      AND role = 'admin'
    )
  );

CREATE POLICY "Admins can manage mystery box items" ON mystery_box_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE LOWER(wallet_address) = LOWER(current_setting('request.jwt.claim.sub', true))
      AND role = 'admin'
    )
  );

CREATE POLICY "Admins can view all purchases" ON user_mystery_boxes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE LOWER(wallet_address) = LOWER(current_setting('request.jwt.claim.sub', true))
      AND role = 'admin'
    )
  );

-- =====================================================
-- SEED DATA - 6 Cool Light-Themed Mystery Boxes
-- =====================================================
INSERT INTO mystery_boxes (name, description, box_image_url, lp_cost, cooldown_minutes, display_order) VALUES
  ('Twilight', 'A mysterious glow from the edge of day and night', '/images/boxes/twilight-box.png', 100, 5, 1),
  ('Aurora', 'Shimmering colors dance in the northern sky', '/images/boxes/aurora-box.png', 250, 10, 2),
  ('Luminescence', 'A soft, ethereal radiance that captivates', '/images/boxes/luminescence-box.png', 500, 15, 3),
  ('Prismatic', 'Where light fractures into a rainbow of possibilities', '/images/boxes/prismatic-box.png', 1000, 20, 4),
  ('Celestial', 'Light from the heavens above', '/images/boxes/celestial-box.png', 2500, 30, 5),
  ('Radiant', 'The ultimate brilliance, pure and blinding', '/images/boxes/radiant-box.png', 5000, 60, 6)
ON CONFLICT (name) DO NOTHING;
