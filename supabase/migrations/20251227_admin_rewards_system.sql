-- Admin-Managed Rewards System
-- Allows admins to fully customize the Rewards page: sections, cards, requirements, and claim logic

-- =====================================================
-- REWARD SECTIONS (Sidebar items)
-- =====================================================
CREATE TABLE IF NOT EXISTS reward_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL, -- URL-friendly identifier (e.g., 'lp-market', 'og-rewards')
  title TEXT NOT NULL,
  description TEXT,
  icon TEXT NOT NULL DEFAULT 'Gift', -- Lucide icon name
  badge_text TEXT, -- Optional badge like "New", "Hot"
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- REWARD CARDS (Claimable rewards within sections)
-- =====================================================
CREATE TABLE IF NOT EXISTS reward_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID NOT NULL REFERENCES reward_sections(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  image_url TEXT, -- Optional card image
  
  -- Reward amount configuration
  lp_amount INTEGER NOT NULL DEFAULT 0, -- LP points awarded
  
  -- Claim interval settings
  interval_type TEXT NOT NULL DEFAULT 'daily' CHECK (interval_type IN ('once', 'hourly', 'daily', 'weekly', 'monthly')),
  interval_value INTEGER NOT NULL DEFAULT 1, -- e.g., 2 for "every 2 days"
  
  -- Requirement configuration (JSON for flexibility)
  requirement_type TEXT NOT NULL DEFAULT 'none' CHECK (requirement_type IN (
    'none',           -- Anyone can claim
    'discord_role',   -- Requires Discord role
    'nft_holder',     -- Requires holding specific NFT collection
    'badge_holder',   -- Requires badge tier
    'wallet_activity',-- Requires certain activity (mints, purchases, etc.)
    'galxe_passport', -- Requires Galxe verification
    'discord_connected' -- Just requires Discord connection
  )),
  requirement_value JSONB DEFAULT '{}', -- Stores requirement-specific data
  -- Examples:
  -- discord_role: {"role_id": "123456789", "role_name": "OG"}
  -- nft_holder: {"collection_address": "0x...", "min_amount": 1}
  -- badge_holder: {"tier": "og", "min_level": 1}
  -- wallet_activity: {"type": "mints", "min_count": 5}
  
  -- Display settings
  button_text TEXT NOT NULL DEFAULT 'Claim',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  
  -- Stats
  total_claims INTEGER NOT NULL DEFAULT 0,
  total_lp_distributed BIGINT NOT NULL DEFAULT 0,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- REWARD CLAIMS (User claim records)
-- =====================================================
CREATE TABLE IF NOT EXISTS reward_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id UUID NOT NULL REFERENCES reward_cards(id) ON DELETE CASCADE,
  wallet_address TEXT NOT NULL,
  discord_id TEXT, -- If claimed via Discord
  lp_awarded INTEGER NOT NULL,
  claimed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  next_claim_at TIMESTAMP WITH TIME ZONE, -- When they can claim again (null for one-time)
  
  -- Unique constraint to prevent double claims within cooldown
  UNIQUE(card_id, wallet_address, claimed_at)
);

-- Create index for faster claim lookups
CREATE INDEX idx_reward_claims_wallet ON reward_claims(wallet_address);
CREATE INDEX idx_reward_claims_card ON reward_claims(card_id);
CREATE INDEX idx_reward_claims_next ON reward_claims(card_id, wallet_address, next_claim_at);

-- =====================================================
-- LUMIO DOLL GAME CONFIGURATION
-- =====================================================
CREATE TABLE IF NOT EXISTS lumio_doll_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  layer_level INTEGER NOT NULL UNIQUE CHECK (layer_level >= 1 AND layer_level <= 10),
  lp_cost INTEGER NOT NULL,
  success_rate INTEGER NOT NULL CHECK (success_rate >= 0 AND success_rate <= 100),
  reward_lp INTEGER NOT NULL,
  layer_name TEXT,
  layer_color TEXT, -- Tailwind gradient class
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default Lumio Doll layers
INSERT INTO lumio_doll_config (layer_level, lp_cost, success_rate, reward_lp, layer_name, layer_color) VALUES
  (1, 10, 90, 15, 'Bronze Shell', 'from-amber-500/20 to-amber-600/20'),
  (2, 20, 75, 40, 'Silver Shell', 'from-gray-400/20 to-gray-500/20'),
  (3, 50, 60, 100, 'Gold Shell', 'from-yellow-400/20 to-yellow-500/20'),
  (4, 100, 45, 250, 'Platinum Shell', 'from-purple-500/20 to-purple-600/20'),
  (5, 200, 30, 1000, 'Diamond Shell', 'from-lumio-primary/20 to-lumio-secondary/20')
ON CONFLICT (layer_level) DO NOTHING;

-- =====================================================
-- LUMIO DOLL GAME HISTORY
-- =====================================================
CREATE TABLE IF NOT EXISTS lumio_doll_games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address TEXT NOT NULL,
  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ended_at TIMESTAMP WITH TIME ZONE,
  final_layer INTEGER NOT NULL DEFAULT 0, -- Highest layer reached
  total_spent INTEGER NOT NULL DEFAULT 0,
  total_won INTEGER NOT NULL DEFAULT 0,
  cashed_out BOOLEAN NOT NULL DEFAULT false,
  game_state TEXT NOT NULL DEFAULT 'playing' CHECK (game_state IN ('playing', 'won', 'lost', 'cashed_out'))
);

CREATE INDEX idx_lumio_doll_wallet ON lumio_doll_games(wallet_address);

-- =====================================================
-- FUNCTIONS
-- =====================================================

-- Function to check if user can claim a reward
CREATE OR REPLACE FUNCTION check_reward_eligibility(
  p_card_id UUID,
  p_wallet_address TEXT,
  p_discord_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_card reward_cards%ROWTYPE;
  v_last_claim reward_claims%ROWTYPE;
  v_can_claim BOOLEAN := false;
  v_reason TEXT := '';
  v_next_claim_at TIMESTAMP WITH TIME ZONE;
  v_requirement_met BOOLEAN := false;
BEGIN
  -- Get the card
  SELECT * INTO v_card FROM reward_cards WHERE id = p_card_id AND is_active = true;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'Reward not found or inactive');
  END IF;
  
  -- Check requirement
  CASE v_card.requirement_type
    WHEN 'none' THEN
      v_requirement_met := true;
    WHEN 'discord_connected' THEN
      v_requirement_met := p_discord_id IS NOT NULL;
      IF NOT v_requirement_met THEN
        v_reason := 'Discord connection required';
      END IF;
    WHEN 'nft_holder' THEN
      -- Check if user holds the required NFT
      SELECT EXISTS(
        SELECT 1 FROM nft_metadata 
        WHERE LOWER(owner_address) = LOWER(p_wallet_address)
        AND LOWER(collection_address) = LOWER(v_card.requirement_value->>'collection_address')
      ) INTO v_requirement_met;
      IF NOT v_requirement_met THEN
        v_reason := 'NFT ownership required';
      END IF;
    WHEN 'badge_holder' THEN
      -- Check user badge tier
      SELECT EXISTS(
        SELECT 1 FROM user_badges 
        WHERE LOWER(wallet_address) = LOWER(p_wallet_address)
        AND tier_name = v_card.requirement_value->>'tier'
      ) INTO v_requirement_met;
      IF NOT v_requirement_met THEN
        v_reason := 'Badge required: ' || COALESCE(v_card.requirement_value->>'tier', 'Unknown');
      END IF;
    WHEN 'galxe_passport' THEN
      SELECT EXISTS(
        SELECT 1 FROM users 
        WHERE LOWER(wallet_address) = LOWER(p_wallet_address)
        AND galxe_verified = true
      ) INTO v_requirement_met;
      IF NOT v_requirement_met THEN
        v_reason := 'Galxe passport verification required';
      END IF;
    ELSE
      -- For discord_role and wallet_activity, we'll check client-side or via API
      v_requirement_met := true;
  END CASE;
  
  IF NOT v_requirement_met THEN
    RETURN jsonb_build_object('eligible', false, 'reason', v_reason);
  END IF;
  
  -- Check cooldown
  SELECT * INTO v_last_claim 
  FROM reward_claims 
  WHERE card_id = p_card_id 
  AND LOWER(wallet_address) = LOWER(p_wallet_address)
  ORDER BY claimed_at DESC
  LIMIT 1;
  
  IF v_last_claim.id IS NOT NULL THEN
    -- Check if still in cooldown
    IF v_card.interval_type = 'once' THEN
      RETURN jsonb_build_object('eligible', false, 'reason', 'Already claimed (one-time reward)');
    END IF;
    
    IF v_last_claim.next_claim_at IS NOT NULL AND v_last_claim.next_claim_at > NOW() THEN
      RETURN jsonb_build_object(
        'eligible', false, 
        'reason', 'Cooldown active',
        'next_claim_at', v_last_claim.next_claim_at,
        'time_remaining_ms', EXTRACT(EPOCH FROM (v_last_claim.next_claim_at - NOW())) * 1000
      );
    END IF;
  END IF;
  
  RETURN jsonb_build_object('eligible', true, 'lp_amount', v_card.lp_amount);
END;
$$;

-- Function to process a reward claim
CREATE OR REPLACE FUNCTION process_reward_claim(
  p_card_id UUID,
  p_wallet_address TEXT,
  p_discord_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_eligibility JSONB;
  v_card reward_cards%ROWTYPE;
  v_next_claim TIMESTAMP WITH TIME ZONE;
  v_claim_id UUID;
BEGIN
  -- Check eligibility first
  v_eligibility := check_reward_eligibility(p_card_id, p_wallet_address, p_discord_id);
  
  IF NOT (v_eligibility->>'eligible')::boolean THEN
    RETURN v_eligibility;
  END IF;
  
  -- Get card details
  SELECT * INTO v_card FROM reward_cards WHERE id = p_card_id;
  
  -- Calculate next claim time
  CASE v_card.interval_type
    WHEN 'once' THEN v_next_claim := NULL;
    WHEN 'hourly' THEN v_next_claim := NOW() + (v_card.interval_value || ' hours')::interval;
    WHEN 'daily' THEN v_next_claim := NOW() + (v_card.interval_value || ' days')::interval;
    WHEN 'weekly' THEN v_next_claim := NOW() + (v_card.interval_value * 7 || ' days')::interval;
    WHEN 'monthly' THEN v_next_claim := NOW() + (v_card.interval_value || ' months')::interval;
  END CASE;
  
  -- Record the claim
  INSERT INTO reward_claims (card_id, wallet_address, discord_id, lp_awarded, next_claim_at)
  VALUES (p_card_id, LOWER(p_wallet_address), p_discord_id, v_card.lp_amount, v_next_claim)
  RETURNING id INTO v_claim_id;
  
  -- Update card stats
  UPDATE reward_cards 
  SET total_claims = total_claims + 1,
      total_lp_distributed = total_lp_distributed + v_card.lp_amount,
      updated_at = NOW()
  WHERE id = p_card_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'claim_id', v_claim_id,
    'lp_awarded', v_card.lp_amount,
    'next_claim_at', v_next_claim,
    'message', 'Successfully claimed ' || v_card.lp_amount || ' LP!'
  );
END;
$$;

-- Function to get all sections with cards for the rewards page
CREATE OR REPLACE FUNCTION get_reward_sections_with_cards()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', s.id,
      'slug', s.slug,
      'title', s.title,
      'description', s.description,
      'icon', s.icon,
      'badge_text', s.badge_text,
      'display_order', s.display_order,
      'cards', (
        SELECT COALESCE(jsonb_agg(
          jsonb_build_object(
            'id', c.id,
            'title', c.title,
            'description', c.description,
            'image_url', c.image_url,
            'lp_amount', c.lp_amount,
            'interval_type', c.interval_type,
            'interval_value', c.interval_value,
            'requirement_type', c.requirement_type,
            'requirement_value', c.requirement_value,
            'button_text', c.button_text,
            'display_order', c.display_order,
            'total_claims', c.total_claims
          ) ORDER BY c.display_order
        ), '[]'::jsonb)
        FROM reward_cards c
        WHERE c.section_id = s.id AND c.is_active = true
      )
    ) ORDER BY s.display_order
  )
  INTO v_result
  FROM reward_sections s
  WHERE s.is_active = true;
  
  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$;

-- =====================================================
-- ROW LEVEL SECURITY
-- =====================================================
ALTER TABLE reward_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE reward_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE reward_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE lumio_doll_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE lumio_doll_games ENABLE ROW LEVEL SECURITY;

-- Public can view active sections and cards
CREATE POLICY "Anyone can view active reward sections" ON reward_sections
  FOR SELECT USING (is_active = true);

CREATE POLICY "Anyone can view active reward cards" ON reward_cards
  FOR SELECT USING (is_active = true);

-- Admins can manage sections and cards
CREATE POLICY "Admins can manage reward sections" ON reward_sections
  FOR ALL USING (
    EXISTS (SELECT 1 FROM admin_wallets WHERE wallet_address = current_setting('app.current_user_wallet', true))
  );

CREATE POLICY "Admins can manage reward cards" ON reward_cards
  FOR ALL USING (
    EXISTS (SELECT 1 FROM admin_wallets WHERE wallet_address = current_setting('app.current_user_wallet', true))
  );

-- Users can view their own claims
CREATE POLICY "Users can view their claims" ON reward_claims
  FOR SELECT USING (LOWER(wallet_address) = LOWER(current_setting('app.current_user_wallet', true)));

-- Claims are inserted via function (SECURITY DEFINER)
CREATE POLICY "Allow claim inserts via function" ON reward_claims
  FOR INSERT WITH CHECK (true);

-- Lumio Doll config viewable by all
CREATE POLICY "Anyone can view doll config" ON lumio_doll_config
  FOR SELECT USING (is_active = true);

CREATE POLICY "Admins can manage doll config" ON lumio_doll_config
  FOR ALL USING (
    EXISTS (SELECT 1 FROM admin_wallets WHERE wallet_address = current_setting('app.current_user_wallet', true))
  );

-- Users can view their own doll games
CREATE POLICY "Users can view their doll games" ON lumio_doll_games
  FOR SELECT USING (LOWER(wallet_address) = LOWER(current_setting('app.current_user_wallet', true)));

CREATE POLICY "Users can insert their doll games" ON lumio_doll_games
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update their doll games" ON lumio_doll_games
  FOR UPDATE USING (LOWER(wallet_address) = LOWER(current_setting('app.current_user_wallet', true)));

-- =====================================================
-- INSERT DEFAULT SECTIONS
-- =====================================================
INSERT INTO reward_sections (slug, title, description, icon, badge_text, display_order) VALUES
  ('overview', 'Overview', 'Your rewards dashboard', 'LayoutDashboard', NULL, 0),
  ('lp-market', 'LP Market', 'Claim bonuses and mint with LP', 'ShoppingBag', 'New', 1),
  ('og', 'OG', 'Rewards for OG badge holders', 'Crown', NULL, 2),
  ('ambassador', 'Ambassador', 'Ambassador program rewards', 'Users', NULL, 3),
  ('lumio-doll', 'Lumio Doll', 'Russian doll LP game', 'Gamepad2', 'Game', 4),
  ('raffle', 'Raffle', 'Enter raffles with LP', 'Ticket', NULL, 5),
  ('partners-reward', 'Partners Reward', 'Partner collaboration rewards', 'Handshake', NULL, 6),
  ('lp-mint', 'LP Mint', 'Mint NFTs using LP tokens', 'Sparkles', NULL, 7)
ON CONFLICT (slug) DO NOTHING;

-- Insert some default reward cards
INSERT INTO reward_cards (section_id, title, description, lp_amount, interval_type, requirement_type, requirement_value, button_text, display_order)
SELECT 
  s.id,
  'Pre Luminary',
  'Daily reward for early supporters',
  50,
  'daily',
  'discord_role',
  '{"role_name": "Pre Luminary"}'::jsonb,
  'Claim',
  1
FROM reward_sections s WHERE s.slug = 'lp-market'
ON CONFLICT DO NOTHING;

INSERT INTO reward_cards (section_id, title, description, lp_amount, interval_type, requirement_type, requirement_value, button_text, display_order)
SELECT 
  s.id,
  'Welcome NFT',
  'Bonus for Welcome Oath holders',
  25,
  'daily',
  'nft_holder',
  '{"collection_address": "0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de"}'::jsonb,
  'Claim',
  2
FROM reward_sections s WHERE s.slug = 'lp-market'
ON CONFLICT DO NOTHING;

INSERT INTO reward_cards (section_id, title, description, lp_amount, interval_type, requirement_type, requirement_value, button_text, display_order)
SELECT 
  s.id,
  'BootCamp',
  'Reward for bootcamp participants',
  100,
  'daily',
  'discord_role',
  '{"role_name": "Bootcamp"}'::jsonb,
  'Claim',
  3
FROM reward_sections s WHERE s.slug = 'lp-market'
ON CONFLICT DO NOTHING;

INSERT INTO reward_cards (section_id, title, description, lp_amount, interval_type, requirement_type, requirement_value, button_text, display_order)
SELECT 
  s.id,
  'OG Role',
  'Exclusive OG member reward',
  75,
  'daily',
  'discord_role',
  '{"role_name": "OG"}'::jsonb,
  'Claim',
  4
FROM reward_sections s WHERE s.slug = 'lp-market'
ON CONFLICT DO NOTHING;

INSERT INTO reward_cards (section_id, title, description, lp_amount, interval_type, requirement_type, requirement_value, button_text, display_order)
SELECT 
  s.id,
  'Server Booster',
  'Thank you for boosting!',
  100,
  'daily',
  'discord_role',
  '{"role_name": "Server Booster"}'::jsonb,
  'Claim',
  5
FROM reward_sections s WHERE s.slug = 'lp-market'
ON CONFLICT DO NOTHING;

INSERT INTO reward_cards (section_id, title, description, lp_amount, interval_type, requirement_type, requirement_value, button_text, display_order)
SELECT 
  s.id,
  'Creator Role',
  'Reward for verified creators',
  50,
  'daily',
  'discord_role',
  '{"role_name": "Creator"}'::jsonb,
  'Claim',
  6
FROM reward_sections s WHERE s.slug = 'lp-market'
ON CONFLICT DO NOTHING;

-- Comments
COMMENT ON TABLE reward_sections IS 'Admin-configurable sidebar sections for the Rewards page';
COMMENT ON TABLE reward_cards IS 'Admin-configurable reward cards that users can claim';
COMMENT ON TABLE reward_claims IS 'Record of all reward claims by users';
COMMENT ON TABLE lumio_doll_config IS 'Admin-configurable Lumio Doll game layers';
COMMENT ON TABLE lumio_doll_games IS 'History of Lumio Doll game sessions';
