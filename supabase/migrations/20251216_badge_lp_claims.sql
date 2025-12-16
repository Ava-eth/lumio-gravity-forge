-- Badge LP Claim Systems with Discord Bot Integration
-- Separate LP claim buttons for badge holders that sync with Discord bot

-- Table for badge-specific LP claim configurations
CREATE TABLE IF NOT EXISTS badge_lp_claims (
    id SERIAL PRIMARY KEY,
    tier_name TEXT NOT NULL CHECK (tier_name IN ('Bronze', 'Silver', 'Gold', 'Platinum')),
    lp_amount INTEGER NOT NULL CHECK (lp_amount > 0),
    cooldown_hours INTEGER NOT NULL DEFAULT 24,
    button_label TEXT NOT NULL,
    enabled BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tier_name)
);

-- Table to track user claim cooldowns
CREATE TABLE IF NOT EXISTS badge_lp_cooldowns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_address TEXT NOT NULL,
    tier_name TEXT NOT NULL,
    last_claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    next_available_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_address, tier_name)
);

-- Insert default configurations (disabled by default)
INSERT INTO badge_lp_claims (tier_name, lp_amount, cooldown_hours, button_label, enabled) VALUES
    ('Bronze', 5, 24, 'Claim Bronze Bonus', false),
    ('Silver', 10, 24, 'Claim Silver Bonus', false),
    ('Gold', 15, 24, 'Claim Gold Bonus', false),
    ('Platinum', 20, 24, 'Claim Platinum Bonus', false)
ON CONFLICT (tier_name) DO UPDATE SET
    lp_amount = EXCLUDED.lp_amount,
    cooldown_hours = EXCLUDED.cooldown_hours,
    button_label = EXCLUDED.button_label,
    updated_at = NOW();

-- Function to check if user can claim badge bonus
CREATE OR REPLACE FUNCTION can_claim_badge_bonus(
    p_wallet_address TEXT,
    p_tier_name TEXT
) RETURNS TABLE (
    can_claim BOOLEAN,
    next_available_at TIMESTAMPTZ,
    seconds_remaining BIGINT,
    lp_amount INTEGER,
    system_enabled BOOLEAN
) AS $$
DECLARE
    v_system RECORD;
    v_cooldown RECORD;
BEGIN
    -- Get system config
    SELECT * INTO v_system FROM badge_lp_claims WHERE tier_name = p_tier_name;
    
    IF v_system IS NULL OR NOT v_system.enabled THEN
        RETURN QUERY SELECT false, NULL::TIMESTAMPTZ, 0::BIGINT, 0, false;
        RETURN;
    END IF;
    
    -- Check cooldown
    SELECT * INTO v_cooldown 
    FROM badge_lp_cooldowns 
    WHERE LOWER(user_address) = LOWER(p_wallet_address) 
    AND tier_name = p_tier_name;
    
    IF v_cooldown IS NULL OR NOW() >= v_cooldown.next_available_at THEN
        RETURN QUERY SELECT true, NULL::TIMESTAMPTZ, 0::BIGINT, v_system.lp_amount, true;
    ELSE
        RETURN QUERY SELECT 
            false,
            v_cooldown.next_available_at,
            EXTRACT(EPOCH FROM (v_cooldown.next_available_at - NOW()))::BIGINT,
            v_system.lp_amount,
            true;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to record badge claim (cooldown only - LP awarded by Discord bot)
CREATE OR REPLACE FUNCTION record_badge_claim(
    p_wallet_address TEXT,
    p_tier_name TEXT
) RETURNS TABLE (
    success BOOLEAN,
    message TEXT,
    next_available_at TIMESTAMPTZ
) AS $$
DECLARE
    v_system RECORD;
    v_can_claim RECORD;
    v_next_time TIMESTAMPTZ;
BEGIN
    -- Get system
    SELECT * INTO v_system FROM badge_lp_claims WHERE tier_name = p_tier_name AND enabled = true;
    
    IF v_system IS NULL THEN
        RETURN QUERY SELECT false, 'Badge bonus system not enabled', NULL::TIMESTAMPTZ;
        RETURN;
    END IF;
    
    -- Check if can claim
    SELECT * INTO v_can_claim FROM can_claim_badge_bonus(p_wallet_address, p_tier_name);
    
    IF NOT v_can_claim.can_claim THEN
        RETURN QUERY SELECT false, 'Cooldown active', v_can_claim.next_available_at;
        RETURN;
    END IF;
    
    -- Calculate next available time
    v_next_time := NOW() + (v_system.cooldown_hours || ' hours')::INTERVAL;
    
    -- Update cooldown
    INSERT INTO badge_lp_cooldowns (user_address, tier_name, last_claimed_at, next_available_at)
    VALUES (LOWER(p_wallet_address), p_tier_name, NOW(), v_next_time)
    ON CONFLICT (user_address, tier_name) DO UPDATE SET
        last_claimed_at = NOW(),
        next_available_at = v_next_time;
    
    RETURN QUERY SELECT true, 'Cooldown recorded', v_next_time;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_badge_lp_cooldowns_user ON badge_lp_cooldowns(user_address, tier_name);
CREATE INDEX IF NOT EXISTS idx_badge_lp_cooldowns_next ON badge_lp_cooldowns(next_available_at);

-- RLS Policies
ALTER TABLE badge_lp_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE badge_lp_cooldowns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Badge LP claims publicly readable" ON badge_lp_claims;
DROP POLICY IF EXISTS "Users can view own cooldowns" ON badge_lp_cooldowns;
DROP POLICY IF EXISTS "Admins manage badge claims" ON badge_lp_claims;

CREATE POLICY "Badge LP claims publicly readable"
    ON badge_lp_claims FOR SELECT TO public USING (true);

CREATE POLICY "Users can view own cooldowns"
    ON badge_lp_cooldowns FOR SELECT TO authenticated
    USING (LOWER(user_address) = LOWER(auth.jwt()->>'wallet_address'));

CREATE POLICY "Admins manage badge claims"
    ON badge_lp_claims FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM admin_wallets aw
            JOIN users u ON LOWER(u.wallet_address) = LOWER(aw.wallet_address)
            WHERE u.id = auth.uid()
            AND ((aw.privileges ->> 'platform_admin')::boolean = true)
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM admin_wallets aw
            JOIN users u ON LOWER(u.wallet_address) = LOWER(aw.wallet_address)
            WHERE u.id = auth.uid()
            AND ((aw.privileges ->> 'platform_admin')::boolean = true)
        )
    );

-- Grant permissions
GRANT EXECUTE ON FUNCTION can_claim_badge_bonus(TEXT, TEXT) TO public, anon, authenticated;
GRANT EXECUTE ON FUNCTION record_badge_claim(TEXT, TEXT) TO public, anon, authenticated;

COMMENT ON TABLE badge_lp_claims IS 'Badge-specific LP bonus claim configurations';
COMMENT ON TABLE badge_lp_cooldowns IS 'Tracks claim cooldowns per user per badge tier';
COMMENT ON FUNCTION can_claim_badge_bonus IS 'Checks if user can claim badge LP bonus';
COMMENT ON FUNCTION record_badge_claim IS 'Records claim attempt (LP awarded via Discord bot)';
