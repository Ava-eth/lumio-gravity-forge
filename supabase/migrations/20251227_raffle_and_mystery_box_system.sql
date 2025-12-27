-- =====================================================
-- RAFFLE SYSTEM
-- =====================================================

-- Drop existing tables if they exist (clean slate)
DROP TABLE IF EXISTS public.raffle_winners CASCADE;
DROP TABLE IF EXISTS public.raffle_entries CASCADE;
DROP TABLE IF EXISTS public.raffles CASCADE;

-- Raffles table
CREATE TABLE public.raffles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Basic Info
  title TEXT NOT NULL,
  description TEXT,
  prize_description TEXT NOT NULL,
  
  -- Media
  banner_image_url TEXT,
  prize_image_url TEXT,
  ticket_image_url TEXT,
  
  -- Dates
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  winner_announcement_date TIMESTAMPTZ,
  
  -- Ticket System (NFT-based)
  ticket_collection_address TEXT NOT NULL,
  ticket_collection_name TEXT,
  
  -- External Links
  mint_link TEXT,
  galxe_quest_link TEXT,
  discord_link TEXT,
  twitter_link TEXT,
  
  -- Status
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'active', 'ended', 'completed')),
  is_featured BOOLEAN NOT NULL DEFAULT false,
  
  -- Stats
  total_entries INTEGER NOT NULL DEFAULT 0,
  unique_participants INTEGER NOT NULL DEFAULT 0,
  
  -- Winner Info
  winner_wallet TEXT,
  winner_ticket_count INTEGER,
  
  CONSTRAINT valid_dates CHECK (end_date > start_date)
);

-- Raffle Entries (tracks user participation via NFT ownership)
CREATE TABLE public.raffle_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  raffle_id UUID NOT NULL REFERENCES public.raffles(id) ON DELETE CASCADE,
  user_wallet TEXT NOT NULL,
  ticket_count INTEGER NOT NULL DEFAULT 0,
  
  UNIQUE(raffle_id, user_wallet)
);

-- Raffle Winners (historical tracking)
CREATE TABLE public.raffle_winners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  raffle_id UUID NOT NULL REFERENCES public.raffles(id) ON DELETE CASCADE,
  winner_wallet TEXT NOT NULL,
  ticket_count INTEGER NOT NULL,
  total_entries INTEGER NOT NULL,
  prize_description TEXT NOT NULL,
  won_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for Raffle System
CREATE INDEX IF NOT EXISTS idx_raffles_status ON public.raffles(status);
CREATE INDEX IF NOT EXISTS idx_raffles_featured ON public.raffles(is_featured) WHERE is_featured = true;
CREATE INDEX IF NOT EXISTS idx_raffles_dates ON public.raffles(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_raffle_entries_wallet ON public.raffle_entries(user_wallet);
CREATE INDEX IF NOT EXISTS idx_raffle_entries_raffle ON public.raffle_entries(raffle_id);
CREATE INDEX IF NOT EXISTS idx_raffle_winners_wallet ON public.raffle_winners(winner_wallet);

-- RPC: Sync user's raffle tickets from NFT ownership
CREATE OR REPLACE FUNCTION public.sync_user_raffle_tickets(
  p_raffle_id UUID,
  p_wallet_address TEXT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_ticket_collection TEXT;
  v_ticket_count INTEGER := 0;
  v_result JSON;
BEGIN
  -- Get the ticket collection address
  SELECT ticket_collection_address INTO v_ticket_collection
  FROM public.raffles
  WHERE id = p_raffle_id;
  
  IF v_ticket_collection IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Raffle not found');
  END IF;
  
  -- Note: In production, this would call Gravity Explorer API to get NFT balance
  -- For now, return a placeholder that frontend will handle
  -- Frontend should call Gravity Explorer API and then call this function with the count
  
  -- Upsert the entry
  INSERT INTO public.raffle_entries (raffle_id, user_wallet, ticket_count, updated_at)
  VALUES (p_raffle_id, p_wallet_address, v_ticket_count, NOW())
  ON CONFLICT (raffle_id, user_wallet)
  DO UPDATE SET 
    ticket_count = EXCLUDED.ticket_count,
    updated_at = NOW()
  RETURNING json_build_object(
    'success', true,
    'ticket_count', ticket_count
  ) INTO v_result;
  
  -- Update raffle stats
  UPDATE public.raffles
  SET 
    total_entries = (SELECT COALESCE(SUM(ticket_count), 0) FROM public.raffle_entries WHERE raffle_id = p_raffle_id),
    unique_participants = (SELECT COUNT(DISTINCT user_wallet) FROM public.raffle_entries WHERE raffle_id = p_raffle_id AND ticket_count > 0)
  WHERE id = p_raffle_id;
  
  RETURN v_result;
END;
$$;

-- RPC: Get raffle statistics
CREATE OR REPLACE FUNCTION public.get_raffle_stats(p_raffle_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSON;
BEGIN
  SELECT json_build_object(
    'total_entries', COALESCE(SUM(ticket_count), 0),
    'unique_participants', COUNT(DISTINCT user_wallet),
    'top_holders', (
      SELECT json_agg(row_to_json(t))
      FROM (
        SELECT user_wallet as wallet, ticket_count as tickets
        FROM public.raffle_entries
        WHERE raffle_id = p_raffle_id AND ticket_count > 0
        ORDER BY ticket_count DESC
        LIMIT 10
      ) t
    )
  ) INTO v_result
  FROM public.raffle_entries
  WHERE raffle_id = p_raffle_id;
  
  RETURN v_result;
END;
$$;

-- RPC: End raffle and pick winner (weighted random based on ticket count)
CREATE OR REPLACE FUNCTION public.end_raffle_and_pick_winner(p_raffle_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_winner RECORD;
  v_total_tickets INTEGER;
  v_random_ticket INTEGER;
  v_cumulative INTEGER := 0;
  v_raffle RECORD;
BEGIN
  -- Get raffle info
  SELECT * INTO v_raffle FROM public.raffles WHERE id = p_raffle_id;
  
  IF v_raffle IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Raffle not found');
  END IF;
  
  IF v_raffle.status = 'completed' THEN
    RETURN json_build_object('success', false, 'error', 'Raffle already completed');
  END IF;
  
  -- Get total tickets
  SELECT COALESCE(SUM(ticket_count), 0) INTO v_total_tickets
  FROM public.raffle_entries
  WHERE raffle_id = p_raffle_id AND ticket_count > 0;
  
  IF v_total_tickets = 0 THEN
    RETURN json_build_object('success', false, 'error', 'No entries in raffle');
  END IF;
  
  -- Pick random ticket number
  v_random_ticket := floor(random() * v_total_tickets)::INTEGER;
  
  -- Find winner using weighted random
  FOR v_winner IN 
    SELECT user_wallet, ticket_count
    FROM public.raffle_entries
    WHERE raffle_id = p_raffle_id AND ticket_count > 0
    ORDER BY user_wallet
  LOOP
    v_cumulative := v_cumulative + v_winner.ticket_count;
    IF v_cumulative > v_random_ticket THEN
      EXIT;
    END IF;
  END LOOP;
  
  -- Update raffle with winner
  UPDATE public.raffles
  SET 
    winner_wallet = v_winner.user_wallet,
    winner_ticket_count = v_winner.ticket_count,
    winner_announcement_date = NOW(),
    status = 'completed'
  WHERE id = p_raffle_id;
  
  -- Record in winners table
  INSERT INTO public.raffle_winners (
    raffle_id, winner_wallet, ticket_count, total_entries, prize_description
  ) VALUES (
    p_raffle_id, v_winner.user_wallet, v_winner.ticket_count, v_total_tickets, v_raffle.prize_description
  );
  
  RETURN json_build_object(
    'success', true,
    'winner_wallet', v_winner.user_wallet,
    'ticket_count', v_winner.ticket_count,
    'total_entries', v_total_tickets
  );
END;
$$;

-- RLS Policies for Raffle System
ALTER TABLE public.raffles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raffle_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raffle_winners ENABLE ROW LEVEL SECURITY;

-- Raffles: Public read, authenticated write
CREATE POLICY "Raffles are viewable by everyone"
  ON public.raffles FOR SELECT
  USING (true);

CREATE POLICY "Raffles are manageable by authenticated users"
  ON public.raffles FOR ALL
  USING (auth.role() = 'authenticated');

-- Raffle Entries: Users can view all, authenticated can modify
CREATE POLICY "Raffle entries are viewable by everyone"
  ON public.raffle_entries FOR SELECT
  USING (true);

CREATE POLICY "Raffle entries are manageable by authenticated users"
  ON public.raffle_entries FOR ALL
  USING (auth.role() = 'authenticated');

-- Raffle Winners: Public read
CREATE POLICY "Raffle winners are viewable by everyone"
  ON public.raffle_winners FOR SELECT
  USING (true);

-- =====================================================
-- MYSTERY BOX SYSTEM
-- =====================================================

-- Drop existing tables if they exist (clean slate)
DROP TABLE IF EXISTS public.user_mystery_boxes CASCADE;
DROP TABLE IF EXISTS public.mystery_box_items CASCADE;
DROP TABLE IF EXISTS public.mystery_boxes CASCADE;

-- Mystery Boxes table (6 light-themed boxes)
CREATE TABLE public.mystery_boxes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  lp_cost INTEGER NOT NULL,
  image_url TEXT,
  
  -- Box theme colors (light-based names)
  theme_color TEXT,
  
  -- Availability
  is_active BOOLEAN NOT NULL DEFAULT true,
  stock_limit INTEGER, -- NULL = unlimited
  stock_remaining INTEGER,
  
  -- Display
  priority INTEGER NOT NULL DEFAULT 0
);

-- Mystery Box Items (what's inside each box)
CREATE TABLE public.mystery_box_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  box_id UUID NOT NULL REFERENCES public.mystery_boxes(id) ON DELETE CASCADE,
  
  name TEXT NOT NULL,
  description TEXT,
  item_type TEXT NOT NULL CHECK (item_type IN ('lp_gain', 'lp_loss', 'g_token', 'merchandise', 'nft', 'game_skin', 'discord_role', 'mystery_box', 'nothing')),
  rarity TEXT NOT NULL CHECK (rarity IN ('common', 'uncommon', 'rare', 'epic', 'legendary')),
  
  -- Drop chance (weighted random)
  drop_weight INTEGER NOT NULL DEFAULT 1, -- Higher = more common
  
  -- Item-specific data (JSON)
  value_data JSONB,
  
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- User Mystery Box Purchases
CREATE TABLE public.user_mystery_boxes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  user_wallet TEXT NOT NULL,
  box_id UUID NOT NULL REFERENCES public.mystery_boxes(id) ON DELETE CASCADE,
  
  -- Purchase details
  lp_cost INTEGER NOT NULL,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Opening details
  opened_at TIMESTAMPTZ,
  claimed_at TIMESTAMPTZ,
  
  -- What was inside
  item_id UUID REFERENCES public.mystery_box_items(id) ON DELETE SET NULL,
  
  -- Status
  status TEXT NOT NULL DEFAULT 'purchased' CHECK (status IN ('purchased', 'opened', 'claimed')),
  
  -- Cooldown (minutes between purchase and opening)
  cooldown_minutes INTEGER NOT NULL DEFAULT 5
);

-- Indexes for Mystery Box System
CREATE INDEX IF NOT EXISTS idx_mystery_boxes_active ON public.mystery_boxes(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_mystery_box_items_box ON public.mystery_box_items(box_id);
CREATE INDEX IF NOT EXISTS idx_user_mystery_boxes_wallet ON public.user_mystery_boxes(user_wallet);
CREATE INDEX IF NOT EXISTS idx_user_mystery_boxes_status ON public.user_mystery_boxes(status);

-- Seed data: 6 Light-themed Mystery Boxes
INSERT INTO public.mystery_boxes (name, description, lp_cost, theme_color, priority) VALUES
  ('Twilight', 'A gentle glow of possibility - entry-level mystery box', 100, '#E0B0FF', 10),
  ('Aurora', 'Dancing lights of fortune - common rewards await', 250, '#B4D7FF', 20),
  ('Luminescence', 'Soft radiance of better odds', 500, '#FFFACD', 30),
  ('Prismatic', 'Refracted light revealing rare treasures', 1000, '#E6E6FA', 40),
  ('Celestial', 'Heavenly brilliance with epic chances', 2500, '#F0F8FF', 50),
  ('Radiant', 'Blinding splendor of legendary rewards', 5000, '#FFF5EE', 60)
ON CONFLICT (name) DO NOTHING;

-- RPC: Purchase mystery box
CREATE OR REPLACE FUNCTION public.purchase_mystery_box(
  p_box_id UUID,
  p_wallet_address TEXT,
  p_lp_cost INTEGER
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_purchase_id UUID;
  v_box RECORD;
BEGIN
  -- Get box details
  SELECT * INTO v_box FROM public.mystery_boxes WHERE id = p_box_id AND is_active = true;
  
  IF v_box IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Box not available');
  END IF;
  
  -- Check stock
  IF v_box.stock_limit IS NOT NULL AND (v_box.stock_remaining IS NULL OR v_box.stock_remaining <= 0) THEN
    RETURN json_build_object('success', false, 'error', 'Box out of stock');
  END IF;
  
  -- Note: LP balance check should be done in frontend before calling this
  
  -- Create purchase record
  INSERT INTO public.user_mystery_boxes (user_wallet, box_id, lp_cost, status)
  VALUES (p_wallet_address, p_box_id, p_lp_cost, 'purchased')
  RETURNING id INTO v_purchase_id;
  
  -- Update stock if limited
  IF v_box.stock_limit IS NOT NULL THEN
    UPDATE public.mystery_boxes
    SET stock_remaining = GREATEST(0, COALESCE(stock_remaining, stock_limit) - 1)
    WHERE id = p_box_id;
  END IF;
  
  RETURN json_build_object(
    'success', true,
    'purchase_id', v_purchase_id,
    'cooldown_minutes', 5
  );
END;
$$;

-- RPC: Open mystery box (weighted random item selection)
CREATE OR REPLACE FUNCTION public.open_mystery_box(p_purchase_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_purchase RECORD;
  v_selected_item RECORD;
  v_total_weight INTEGER;
  v_random_weight INTEGER;
  v_cumulative_weight INTEGER := 0;
BEGIN
  -- Get purchase details
  SELECT * INTO v_purchase FROM public.user_mystery_boxes WHERE id = p_purchase_id;
  
  IF v_purchase IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Purchase not found');
  END IF;
  
  IF v_purchase.status != 'purchased' THEN
    RETURN json_build_object('success', false, 'error', 'Box already opened');
  END IF;
  
  -- Check cooldown (5 minutes default)
  IF NOW() < (v_purchase.purchased_at + (v_purchase.cooldown_minutes || ' minutes')::INTERVAL) THEN
    RETURN json_build_object(
      'success', false, 
      'error', 'Cooldown not expired',
      'wait_until', v_purchase.purchased_at + (v_purchase.cooldown_minutes || ' minutes')::INTERVAL
    );
  END IF;
  
  -- Calculate total weight of all active items in this box
  SELECT COALESCE(SUM(drop_weight), 0) INTO v_total_weight
  FROM public.mystery_box_items
  WHERE box_id = v_purchase.box_id AND is_active = true;
  
  IF v_total_weight = 0 THEN
    RETURN json_build_object('success', false, 'error', 'No items configured for this box');
  END IF;
  
  -- Pick random weighted item
  v_random_weight := floor(random() * v_total_weight)::INTEGER;
  
  -- Find the selected item using cumulative weights
  FOR v_selected_item IN
    SELECT * FROM public.mystery_box_items
    WHERE box_id = v_purchase.box_id AND is_active = true
    ORDER BY drop_weight DESC, created_at
  LOOP
    v_cumulative_weight := v_cumulative_weight + v_selected_item.drop_weight;
    IF v_cumulative_weight > v_random_weight THEN
      EXIT;
    END IF;
  END LOOP;
  
  -- Update purchase with selected item
  UPDATE public.user_mystery_boxes
  SET 
    item_id = v_selected_item.id,
    opened_at = NOW(),
    status = 'opened'
  WHERE id = p_purchase_id;
  
  RETURN json_build_object(
    'success', true,
    'item', row_to_json(v_selected_item)
  );
END;
$$;

-- RPC: Claim mystery box reward
CREATE OR REPLACE FUNCTION public.claim_mystery_box_reward(p_purchase_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_purchase RECORD;
  v_item RECORD;
BEGIN
  -- Get purchase and item details
  SELECT umb.*, mbi.*
  INTO v_purchase
  FROM public.user_mystery_boxes umb
  JOIN public.mystery_box_items mbi ON umb.item_id = mbi.id
  WHERE umb.id = p_purchase_id;
  
  IF v_purchase IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Purchase not found');
  END IF;
  
  IF v_purchase.status != 'opened' THEN
    RETURN json_build_object('success', false, 'error', 'Reward already claimed or box not opened');
  END IF;
  
  -- Mark as claimed
  UPDATE public.user_mystery_boxes
  SET 
    claimed_at = NOW(),
    status = 'claimed'
  WHERE id = p_purchase_id;
  
  -- Note: Actual reward processing (LP, NFTs, etc.) should be handled by frontend/backend
  -- This just marks the claim
  
  RETURN json_build_object(
    'success', true,
    'item_type', v_purchase.item_type,
    'item_name', v_purchase.name,
    'value_data', v_purchase.value_data
  );
END;
$$;

-- RLS Policies for Mystery Box System
ALTER TABLE public.mystery_boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mystery_box_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_mystery_boxes ENABLE ROW LEVEL SECURITY;

-- Mystery Boxes: Public read, authenticated write
CREATE POLICY "Mystery boxes are viewable by everyone"
  ON public.mystery_boxes FOR SELECT
  USING (true);

CREATE POLICY "Mystery boxes are manageable by authenticated users"
  ON public.mystery_boxes FOR ALL
  USING (auth.role() = 'authenticated');

-- Mystery Box Items: Public read, authenticated write
CREATE POLICY "Mystery box items are viewable by everyone"
  ON public.mystery_box_items FOR SELECT
  USING (true);

CREATE POLICY "Mystery box items are manageable by authenticated users"
  ON public.mystery_box_items FOR ALL
  USING (auth.role() = 'authenticated');

-- User Mystery Boxes: Users can view and manage their own purchases
CREATE POLICY "Users can view their own mystery box purchases"
  ON public.user_mystery_boxes FOR SELECT
  USING (user_wallet = current_setting('request.jwt.claims', true)::json->>'wallet_address');

CREATE POLICY "Users can manage their own mystery box purchases"
  ON public.user_mystery_boxes FOR ALL
  USING (user_wallet = current_setting('request.jwt.claims', true)::json->>'wallet_address')
  WITH CHECK (user_wallet = current_setting('request.jwt.claims', true)::json->>'wallet_address');

-- =====================================================
-- GRANTS
-- =====================================================

-- Grant usage on all tables
GRANT SELECT ON public.raffles TO anon, authenticated;
GRANT SELECT ON public.raffle_entries TO anon, authenticated;
GRANT SELECT ON public.raffle_winners TO anon, authenticated;
GRANT SELECT ON public.mystery_boxes TO anon, authenticated;
GRANT SELECT ON public.mystery_box_items TO anon, authenticated;
GRANT SELECT ON public.user_mystery_boxes TO anon, authenticated;

GRANT ALL ON public.raffles TO authenticated;
GRANT ALL ON public.raffle_entries TO authenticated;
GRANT ALL ON public.raffle_winners TO authenticated;
GRANT ALL ON public.mystery_boxes TO authenticated;
GRANT ALL ON public.mystery_box_items TO authenticated;
GRANT ALL ON public.user_mystery_boxes TO authenticated;

-- Grant execute on RPC functions
GRANT EXECUTE ON FUNCTION public.sync_user_raffle_tickets TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_raffle_stats TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.end_raffle_and_pick_winner TO authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_mystery_box TO authenticated;
GRANT EXECUTE ON FUNCTION public.open_mystery_box TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_mystery_box_reward TO authenticated;
