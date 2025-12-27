-- Raffle System for Rewards Page
-- One featured raffle card with countdown, ticket tracking, and winner history

-- =====================================================
-- RAFFLES
-- =====================================================
CREATE TABLE IF NOT EXISTS raffles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  banner_image_url TEXT, -- Large banner for the raffle card
  prize_description TEXT NOT NULL,
  prize_image_url TEXT,
  
  -- Timing
  start_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  end_date TIMESTAMP WITH TIME ZONE NOT NULL,
  winner_announcement_date TIMESTAMP WITH TIME ZONE,
  
  -- Ticket Details
  ticket_collection_address TEXT NOT NULL, -- NFT collection address for tickets
  ticket_collection_name TEXT,
  ticket_image_url TEXT,
  
  -- External Links
  mint_link TEXT, -- Link to mint tickets
  galxe_quest_link TEXT, -- Galxe quest for additional entries
  discord_link TEXT,
  twitter_link TEXT,
  
  -- Status
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN (
    'upcoming',  -- Not started yet
    'active',    -- Currently running
    'ended',     -- Ended, picking winner
    'completed'  -- Winner announced
  )),
  
  -- Winner Info (filled after raffle ends)
  winner_wallet TEXT,
  winner_ticket_count INTEGER,
  total_entries INTEGER DEFAULT 0,
  
  -- Display
  is_featured BOOLEAN NOT NULL DEFAULT false, -- Show as main raffle
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_raffles_status ON raffles(status);
CREATE INDEX idx_raffles_featured ON raffles(is_featured, status);

-- =====================================================
-- RAFFLE ENTRIES (User Ticket Holdings)
-- =====================================================
CREATE TABLE IF NOT EXISTS raffle_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  raffle_id UUID NOT NULL REFERENCES raffles(id) ON DELETE CASCADE,
  user_wallet TEXT NOT NULL,
  ticket_count INTEGER NOT NULL DEFAULT 0, -- Number of tickets held
  last_checked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(raffle_id, user_wallet)
);

CREATE INDEX idx_raffle_entries_user ON raffle_entries(user_wallet);
CREATE INDEX idx_raffle_entries_raffle ON raffle_entries(raffle_id);

-- =====================================================
-- RAFFLE WINNERS HISTORY
-- =====================================================
CREATE TABLE IF NOT EXISTS raffle_winners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  raffle_id UUID NOT NULL REFERENCES raffles(id) ON DELETE CASCADE,
  winner_wallet TEXT NOT NULL,
  ticket_count INTEGER NOT NULL,
  total_entries INTEGER NOT NULL,
  prize_description TEXT NOT NULL,
  won_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  claimed BOOLEAN NOT NULL DEFAULT false,
  claimed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_raffle_winners_wallet ON raffle_winners(winner_wallet);
CREATE INDEX idx_raffle_winners_raffle ON raffle_winners(raffle_id);

-- =====================================================
-- FUNCTIONS
-- =====================================================

-- Get or update user's ticket count for a raffle
CREATE OR REPLACE FUNCTION sync_user_raffle_tickets(
  p_raffle_id UUID,
  p_wallet_address TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_raffle raffles%ROWTYPE;
  v_ticket_count INTEGER := 0;
BEGIN
  -- Get raffle details
  SELECT * INTO v_raffle FROM raffles WHERE id = p_raffle_id;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'Raffle not found');
  END IF;
  
  -- Count NFTs from ticket collection owned by user
  SELECT COUNT(*) INTO v_ticket_count
  FROM nft_metadata
  WHERE LOWER(collection_address) = LOWER(v_raffle.ticket_collection_address)
  AND LOWER(owner_address) = LOWER(p_wallet_address);
  
  -- Upsert entry
  INSERT INTO raffle_entries (raffle_id, user_wallet, ticket_count, last_checked_at)
  VALUES (p_raffle_id, LOWER(p_wallet_address), v_ticket_count, NOW())
  ON CONFLICT (raffle_id, user_wallet)
  DO UPDATE SET
    ticket_count = v_ticket_count,
    last_checked_at = NOW(),
    updated_at = NOW();
  
  -- Update total entries count
  UPDATE raffles
  SET total_entries = (
    SELECT COALESCE(SUM(ticket_count), 0)
    FROM raffle_entries
    WHERE raffle_id = p_raffle_id
  )
  WHERE id = p_raffle_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'ticket_count', v_ticket_count,
    'collection_address', v_raffle.ticket_collection_address
  );
END;
$$;

-- Get raffle statistics
CREATE OR REPLACE FUNCTION get_raffle_stats(p_raffle_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_stats JSONB;
BEGIN
  SELECT jsonb_build_object(
    'total_entries', COALESCE(SUM(ticket_count), 0),
    'unique_participants', COUNT(DISTINCT user_wallet),
    'top_holders', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'wallet', user_wallet,
          'tickets', ticket_count
        ) ORDER BY ticket_count DESC
      )
      FROM (
        SELECT user_wallet, ticket_count
        FROM raffle_entries
        WHERE raffle_id = p_raffle_id
        ORDER BY ticket_count DESC
        LIMIT 10
      ) top
    )
  ) INTO v_stats
  FROM raffle_entries
  WHERE raffle_id = p_raffle_id;
  
  RETURN v_stats;
END;
$$;

-- End raffle and pick winner
CREATE OR REPLACE FUNCTION end_raffle_and_pick_winner(
  p_raffle_id UUID,
  p_winner_wallet TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_raffle raffles%ROWTYPE;
  v_winner raffle_entries%ROWTYPE;
  v_total_entries INTEGER;
BEGIN
  -- Get raffle
  SELECT * INTO v_raffle FROM raffles WHERE id = p_raffle_id;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'Raffle not found');
  END IF;
  
  -- Get winner's ticket count
  SELECT * INTO v_winner 
  FROM raffle_entries 
  WHERE raffle_id = p_raffle_id 
  AND LOWER(user_wallet) = LOWER(p_winner_wallet);
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'Winner not found in entries');
  END IF;
  
  -- Get total entries
  SELECT COALESCE(SUM(ticket_count), 0) INTO v_total_entries
  FROM raffle_entries
  WHERE raffle_id = p_raffle_id;
  
  -- Update raffle
  UPDATE raffles
  SET 
    status = 'completed',
    winner_wallet = LOWER(p_winner_wallet),
    winner_ticket_count = v_winner.ticket_count,
    total_entries = v_total_entries,
    winner_announcement_date = NOW(),
    updated_at = NOW()
  WHERE id = p_raffle_id;
  
  -- Record winner
  INSERT INTO raffle_winners (
    raffle_id,
    winner_wallet,
    ticket_count,
    total_entries,
    prize_description
  ) VALUES (
    p_raffle_id,
    LOWER(p_winner_wallet),
    v_winner.ticket_count,
    v_total_entries,
    v_raffle.prize_description
  );
  
  RETURN jsonb_build_object(
    'success', true,
    'winner_wallet', p_winner_wallet,
    'ticket_count', v_winner.ticket_count,
    'total_entries', v_total_entries
  );
END;
$$;

-- =====================================================
-- ROW LEVEL SECURITY
-- =====================================================
ALTER TABLE raffles ENABLE ROW LEVEL SECURITY;
ALTER TABLE raffle_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE raffle_winners ENABLE ROW LEVEL SECURITY;

-- Anyone can view active raffles
CREATE POLICY "Anyone can view raffles" ON raffles
  FOR SELECT USING (true);

-- Users can view their own entries
CREATE POLICY "Users can view their own raffle entries" ON raffle_entries
  FOR SELECT USING (
    LOWER(user_wallet) = LOWER(current_setting('request.jwt.claim.sub', true))
  );

-- Anyone can view winners
CREATE POLICY "Anyone can view raffle winners" ON raffle_winners
  FOR SELECT USING (true);

-- Admin policies
CREATE POLICY "Admins can manage raffles" ON raffles
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE LOWER(wallet_address) = LOWER(current_setting('request.jwt.claim.sub', true))
      AND role = 'admin'
    )
  );

CREATE POLICY "Admins can manage raffle entries" ON raffle_entries
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE LOWER(wallet_address) = LOWER(current_setting('request.jwt.claim.sub', true))
      AND role = 'admin'
    )
  );

CREATE POLICY "Admins can manage raffle winners" ON raffle_winners
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE LOWER(wallet_address) = LOWER(current_setting('request.jwt.claim.sub', true))
      AND role = 'admin'
    )
  );
