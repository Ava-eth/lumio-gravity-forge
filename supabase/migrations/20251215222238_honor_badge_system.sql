-- Honor Badge System
-- Provides NFT collection-based badge tiers with associated perks

-- Table to store badge tier configuration
CREATE TABLE IF NOT EXISTS badge_tiers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    collection_address TEXT NOT NULL UNIQUE,
    tier_name TEXT NOT NULL CHECK (tier_name IN ('Bronze', 'Silver', 'Gold', 'Platinum')),
    tier_level INTEGER NOT NULL CHECK (tier_level BETWEEN 1 AND 4),
    perk_lp_multiplier DECIMAL(3,2) NOT NULL DEFAULT 1.00,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert initial badge tier configuration
-- Replace these addresses with actual collection addresses
INSERT INTO badge_tiers (collection_address, tier_name, tier_level, perk_lp_multiplier) VALUES
    ('0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de', 'Bronze', 1, 2.00),  -- A-Collection
    ('00xe869068f5ebf5796a98a22007f1a0786e015734c', 'Silver', 2, 3.00),  -- B-Collection (TODO: Update)
    ('0x0000000000000000000000000000000000000003', 'Gold', 3, 4.00)     -- C-Collection (TODO: Update)
ON CONFLICT (collection_address) DO UPDATE SET
    tier_name = EXCLUDED.tier_name,
    tier_level = EXCLUDED.tier_level,
    perk_lp_multiplier = EXCLUDED.perk_lp_multiplier,
    updated_at = NOW();
-- Note: Platinum tier (level 4, 5x multiplier) is automatically granted when user owns all three

-- Table to track user's current badge tier (cached for performance)
CREATE TABLE IF NOT EXISTS user_badges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_address TEXT NOT NULL UNIQUE,
    current_tier TEXT NOT NULL CHECK (current_tier IN ('None', 'Bronze', 'Silver', 'Gold', 'Platinum')),
    tier_level INTEGER NOT NULL DEFAULT 0 CHECK (tier_level BETWEEN 0 AND 4),
    owned_collections TEXT[] DEFAULT ARRAY[]::TEXT[],
    lp_multiplier DECIMAL(3,2) NOT NULL DEFAULT 1.00,
    last_checked_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Function to calculate user's badge tier based on NFT ownership
CREATE OR REPLACE FUNCTION calculate_user_badge_tier(wallet_address TEXT)
RETURNS TABLE (
    tier_name TEXT,
    tier_level INTEGER,
    owned_collections TEXT[],
    lp_multiplier DECIMAL(3,2)
) AS $$
DECLARE
    owned_addrs TEXT[];
    max_tier_level INTEGER := 0;
    best_tier_name TEXT := 'None';
    total_multiplier DECIMAL(3,2) := 1.00;
BEGIN
    -- Get unique collection addresses owned by the user from nft_metadata
    SELECT ARRAY_AGG(DISTINCT LOWER(collection_address))
    INTO owned_addrs
    FROM nft_metadata
    WHERE LOWER(owner_address) = LOWER(wallet_address);

    -- If no NFTs owned, return None tier
    IF owned_addrs IS NULL OR array_length(owned_addrs, 1) = 0 THEN
        RETURN QUERY SELECT 'None'::TEXT, 0, ARRAY[]::TEXT[], 1.00::DECIMAL(3,2);
        RETURN;
    END IF;

    -- Check how many badge-eligible collections user owns
    SELECT MAX(bt.tier_level), MAX(bt.tier_name), MAX(bt.perk_lp_multiplier)
    INTO max_tier_level, best_tier_name, total_multiplier
    FROM badge_tiers bt
    WHERE LOWER(bt.collection_address) = ANY(owned_addrs);

    -- Check if user owns all three collections for Platinum tier
    IF (
        SELECT COUNT(*)
        FROM badge_tiers bt
        WHERE LOWER(bt.collection_address) = ANY(owned_addrs)
    ) >= 3 THEN
        max_tier_level := 4;
        best_tier_name := 'Platinum';
        total_multiplier := 5.00;
    END IF;

    -- Return the highest tier achieved
    RETURN QUERY SELECT 
        COALESCE(best_tier_name, 'None')::TEXT,
        COALESCE(max_tier_level, 0),
        COALESCE(owned_addrs, ARRAY[]::TEXT[]),
        COALESCE(total_multiplier, 1.00)::DECIMAL(3,2);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to refresh user's badge tier (call this after NFT transfers)
CREATE OR REPLACE FUNCTION refresh_user_badge(wallet_address TEXT)
RETURNS VOID AS $$
DECLARE
    tier_data RECORD;
BEGIN
    -- Calculate current tier
    SELECT * INTO tier_data
    FROM calculate_user_badge_tier(wallet_address)
    LIMIT 1;

    -- Upsert user_badges table
    INSERT INTO user_badges (
        user_address,
        current_tier,
        tier_level,
        owned_collections,
        lp_multiplier,
        last_checked_at,
        updated_at
    ) VALUES (
        LOWER(wallet_address),
        tier_data.tier_name,
        tier_data.tier_level,
        tier_data.owned_collections,
        tier_data.lp_multiplier,
        NOW(),
        NOW()
    )
    ON CONFLICT (user_address)
    DO UPDATE SET
        current_tier = EXCLUDED.current_tier,
        tier_level = EXCLUDED.tier_level,
        owned_collections = EXCLUDED.owned_collections,
        lp_multiplier = EXCLUDED.lp_multiplier,
        last_checked_at = NOW(),
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_user_badges_address ON user_badges(user_address);
CREATE INDEX IF NOT EXISTS idx_badge_tiers_collection ON badge_tiers(collection_address);
CREATE INDEX IF NOT EXISTS idx_nft_metadata_owner_collection ON nft_metadata(owner_address, collection_address);

-- Enable RLS
ALTER TABLE badge_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Badge tiers are publicly readable" ON badge_tiers;
DROP POLICY IF EXISTS "User badges are publicly readable" ON user_badges;
DROP POLICY IF EXISTS "Only service role can manage badge tiers" ON badge_tiers;

-- RLS Policies: Anyone can read badge configuration and user badges
CREATE POLICY "Badge tiers are publicly readable"
    ON badge_tiers FOR SELECT
    TO public
    USING (true);

CREATE POLICY "User badges are publicly readable"
    ON user_badges FOR SELECT
    TO public
    USING (true);

-- Only service role can update badge configuration
CREATE POLICY "Only service role can manage badge tiers"
    ON badge_tiers FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION calculate_user_badge_tier(TEXT) TO public, anon, authenticated;
GRANT EXECUTE ON FUNCTION refresh_user_badge(TEXT) TO public, anon, authenticated;

COMMENT ON TABLE badge_tiers IS 'Configuration for NFT collection-based badge tiers and perks';
COMMENT ON TABLE user_badges IS 'Cached badge tier status for users';
COMMENT ON FUNCTION calculate_user_badge_tier IS 'Calculates user badge tier from NFT ownership';
COMMENT ON FUNCTION refresh_user_badge IS 'Updates cached badge tier for a user';
