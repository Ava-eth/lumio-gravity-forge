-- Badge-Tier LP Claim Systems
-- Separate LP claim systems specifically for badge tier holders
-- These work alongside the regular LP claim systems to provide bonus LP

-- Table to store badge-specific LP claim system configurations
CREATE TABLE IF NOT EXISTS badge_lp_claim_systems (
    id SERIAL PRIMARY KEY,
    tier_name TEXT NOT NULL CHECK (tier_name IN ('Bronze', 'Silver', 'Gold', 'Platinum')),
    points_amount INTEGER NOT NULL CHECK (points_amount > 0),
    interval_type TEXT NOT NULL CHECK (interval_type IN ('hours', 'days')),
    interval_value INTEGER NOT NULL CHECK (interval_value > 0),
    button_text TEXT NOT NULL DEFAULT 'Claim Badge Bonus',
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tier_name)
);

-- Table to track badge LP claim cooldowns per user
CREATE TABLE IF NOT EXISTS badge_lp_claim_cooldowns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_address TEXT NOT NULL,
    tier_name TEXT NOT NULL CHECK (tier_name IN ('Bronze', 'Silver', 'Gold', 'Platinum')),
    last_claim_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    next_claim_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_address, tier_name)
);

-- Insert default badge LP claim systems
-- Bronze gets +5 LP (total 10 with regular 5 LP claim)
-- Silver gets +10 LP (total 15 with regular 5 LP claim)
-- Gold gets +15 LP (total 20 with regular 5 LP claim)
-- Platinum gets +20 LP (total 25 with regular 5 LP claim)
INSERT INTO badge_lp_claim_systems (tier_name, points_amount, interval_type, interval_value, button_text) VALUES
    ('Bronze', 5, 'days', 1, 'Claim Bronze Bonus'),
    ('Silver', 10, 'days', 1, 'Claim Silver Bonus'),
    ('Gold', 15, 'days', 1, 'Claim Gold Bonus'),
    ('Platinum', 20, 'days', 1, 'Claim Platinum Bonus')
ON CONFLICT (tier_name) DO UPDATE SET
    points_amount = EXCLUDED.points_amount,
    interval_type = EXCLUDED.interval_type,
    interval_value = EXCLUDED.interval_value,
    button_text = EXCLUDED.button_text,
    updated_at = NOW();

-- Function to check if user can claim badge LP
CREATE OR REPLACE FUNCTION can_claim_badge_lp(
    p_user_address TEXT,
    p_tier_name TEXT
) RETURNS TABLE (
    can_claim BOOLEAN,
    cooldown_active BOOLEAN,
    time_remaining_ms BIGINT,
    next_claim_at TIMESTAMPTZ,
    last_claimed_at TIMESTAMPTZ
) AS $$
DECLARE
    v_cooldown RECORD;
    v_system RECORD;
BEGIN
    -- Get the badge LP claim system
    SELECT * INTO v_system
    FROM badge_lp_claim_systems
    WHERE tier_name = p_tier_name AND enabled = true;

    IF v_system IS NULL THEN
        RETURN QUERY SELECT false, false, 0::BIGINT, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
        RETURN;
    END IF;

    -- Check cooldown
    SELECT * INTO v_cooldown
    FROM badge_lp_claim_cooldowns
    WHERE user_address = LOWER(p_user_address)
      AND tier_name = p_tier_name;

    IF v_cooldown IS NULL THEN
        -- No cooldown, can claim
        RETURN QUERY SELECT true, false, 0::BIGINT, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
        RETURN;
    END IF;

    -- Check if cooldown expired
    IF NOW() >= v_cooldown.next_claim_at THEN
        RETURN QUERY SELECT 
            true,
            false,
            0::BIGINT,
            v_cooldown.next_claim_at,
            v_cooldown.last_claim_at;
    ELSE
        RETURN QUERY SELECT 
            false,
            true,
            EXTRACT(EPOCH FROM (v_cooldown.next_claim_at - NOW()))::BIGINT * 1000,
            v_cooldown.next_claim_at,
            v_cooldown.last_claim_at;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to process badge LP claim
CREATE OR REPLACE FUNCTION claim_badge_lp(
    p_user_address TEXT,
    p_tier_name TEXT
) RETURNS TABLE (
    success BOOLEAN,
    points_awarded INTEGER,
    message TEXT,
    next_claim_at TIMESTAMPTZ
) AS $$
DECLARE
    v_system RECORD;
    v_can_claim RECORD;
    v_next_claim TIMESTAMPTZ;
    v_user_id UUID;
BEGIN
    -- Get the badge LP claim system
    SELECT * INTO v_system
    FROM badge_lp_claim_systems
    WHERE tier_name = p_tier_name AND enabled = true;

    IF v_system IS NULL THEN
        RETURN QUERY SELECT false, 0, 'Badge LP claim system not found or disabled', NULL::TIMESTAMPTZ;
        RETURN;
    END IF;

    -- Check if user can claim
    SELECT * INTO v_can_claim
    FROM can_claim_badge_lp(p_user_address, p_tier_name);

    IF NOT v_can_claim.can_claim THEN
        RETURN QUERY SELECT 
            false, 
            0, 
            'Cooldown active. Please wait before claiming again.', 
            v_can_claim.next_claim_at;
        RETURN;
    END IF;

    -- Get user ID from wallet address
    SELECT id INTO v_user_id
    FROM users
    WHERE LOWER(wallet_address) = LOWER(p_user_address);

    IF v_user_id IS NULL THEN
        RETURN QUERY SELECT false, 0, 'User not found', NULL::TIMESTAMPTZ;
        RETURN;
    END IF;

    -- Calculate next claim time
    IF v_system.interval_type = 'hours' THEN
        v_next_claim := NOW() + (v_system.interval_value || ' hours')::INTERVAL;
    ELSE
        v_next_claim := NOW() + (v_system.interval_value || ' days')::INTERVAL;
    END IF;

    -- Update or insert cooldown
    INSERT INTO badge_lp_claim_cooldowns (
        user_address,
        tier_name,
        last_claim_at,
        next_claim_at,
        updated_at
    ) VALUES (
        LOWER(p_user_address),
        p_tier_name,
        NOW(),
        v_next_claim,
        NOW()
    )
    ON CONFLICT (user_address, tier_name)
    DO UPDATE SET
        last_claim_at = NOW(),
        next_claim_at = v_next_claim,
        updated_at = NOW();

    -- **CRITICAL: Award LP points to leaderboard_points table**
    INSERT INTO leaderboard_points (user_id, points, source, created_at)
    VALUES (v_user_id, v_system.points_amount, 'badge_bonus_' || LOWER(p_tier_name), NOW())
    ON CONFLICT (user_id) DO UPDATE SET
        points = leaderboard_points.points + EXCLUDED.points,
        updated_at = NOW();

    -- Record activity for transparency
    INSERT INTO activities (
        user_address,
        activity_type,
        description,
        metadata,
        created_at
    ) VALUES (
        LOWER(p_user_address),
        'lp_claim',
        'Claimed ' || v_system.points_amount || ' LP (' || p_tier_name || ' badge bonus)',
        jsonb_build_object(
            'points', v_system.points_amount,
            'source', 'badge_bonus',
            'tier', p_tier_name,
            'system_id', v_system.id
        ),
        NOW()
    );

    -- Return success
    RETURN QUERY SELECT 
        true, 
        v_system.points_amount, 
        'Badge bonus LP claimed successfully!', 
        v_next_claim;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get all badge LP claim systems
CREATE OR REPLACE FUNCTION get_badge_lp_claim_systems()
RETURNS TABLE (
    id INTEGER,
    tier_name TEXT,
    points_amount INTEGER,
    interval_type TEXT,
    interval_value INTEGER,
    button_text TEXT,
    enabled BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        blcs.id,
        blcs.tier_name,
        blcs.points_amount,
        blcs.interval_type,
        blcs.interval_value,
        blcs.button_text,
        blcs.enabled
    FROM badge_lp_claim_systems blcs
    ORDER BY 
        CASE blcs.tier_name
            WHEN 'Bronze' THEN 1
            WHEN 'Silver' THEN 2
            WHEN 'Gold' THEN 3
            WHEN 'Platinum' THEN 4
        END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_badge_lp_cooldowns_user_tier ON badge_lp_claim_cooldowns(user_address, tier_name);
CREATE INDEX IF NOT EXISTS idx_badge_lp_cooldowns_next_claim ON badge_lp_claim_cooldowns(next_claim_at);

-- Enable RLS
ALTER TABLE badge_lp_claim_systems ENABLE ROW LEVEL SECURITY;
ALTER TABLE badge_lp_claim_cooldowns ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Badge LP systems are publicly readable"
    ON badge_lp_claim_systems FOR SELECT
    TO public
    USING (true);

CREATE POLICY "Users can view their own badge LP cooldowns"
    ON badge_lp_claim_cooldowns FOR SELECT
    TO authenticated
    USING (LOWER(user_address) = LOWER(auth.jwt()->>'wallet_address'));

CREATE POLICY "Only admins can manage badge LP systems"
    ON badge_lp_claim_systems FOR ALL
    TO authenticated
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

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION can_claim_badge_lp(TEXT, TEXT) TO public, anon, authenticated;
GRANT EXECUTE ON FUNCTION claim_badge_lp(TEXT, TEXT) TO public, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_badge_lp_claim_systems() TO public, anon, authenticated;

COMMENT ON TABLE badge_lp_claim_systems IS 'Badge-tier specific LP claim systems (bonus LP for badge holders)';
COMMENT ON TABLE badge_lp_claim_cooldowns IS 'Tracks cooldowns for badge LP claims per user';
COMMENT ON FUNCTION can_claim_badge_lp IS 'Checks if user can claim badge-specific LP bonus';
COMMENT ON FUNCTION claim_badge_lp IS 'Processes badge LP claim and updates cooldown';
COMMENT ON FUNCTION get_badge_lp_claim_systems IS 'Returns all badge LP claim system configurations';
