-- ============================================================================
-- BOOTCAMP SIGNUPS TABLE
-- ============================================================================
-- This migration creates a table to track bootcamp participant signups
-- with collection ownership verification
-- ============================================================================

-- Create bootcamp_signups table
CREATE TABLE IF NOT EXISTS bootcamp_signups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  wallet_address TEXT NOT NULL,
  full_name TEXT NOT NULL,
  discord_link TEXT,
  project_name TEXT NOT NULL,
  collection_address TEXT NOT NULL,
  is_verified BOOLEAN DEFAULT false,
  verified_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(user_id),
  UNIQUE(wallet_address)
);

-- Create indexes
CREATE INDEX idx_bootcamp_signups_user_id ON bootcamp_signups(user_id);
CREATE INDEX idx_bootcamp_signups_wallet ON bootcamp_signups(wallet_address);
CREATE INDEX idx_bootcamp_signups_collection ON bootcamp_signups(collection_address);
CREATE INDEX idx_bootcamp_signups_verified ON bootcamp_signups(is_verified);
CREATE INDEX idx_bootcamp_signups_created ON bootcamp_signups(created_at DESC);

-- Add RLS policies
ALTER TABLE bootcamp_signups ENABLE ROW LEVEL SECURITY;

-- Users can view their own signup
CREATE POLICY "Users can view own bootcamp signup"
  ON bootcamp_signups
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can insert their own signup
CREATE POLICY "Users can create own bootcamp signup"
  ON bootcamp_signups
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own signup
CREATE POLICY "Users can update own bootcamp signup"
  ON bootcamp_signups
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Admins can view all signups
CREATE POLICY "Admins can view all bootcamp signups"
  ON bootcamp_signups
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address = current_setting('request.jwt.claim.wallet_address'::text, true)
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

-- Admins can update signups (for verification)
CREATE POLICY "Admins can update bootcamp signups"
  ON bootcamp_signups
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address = current_setting('request.jwt.claim.wallet_address'::text, true)
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

-- Create function to check if user owns collection
CREATE OR REPLACE FUNCTION verify_collection_ownership(
  p_wallet_address TEXT,
  p_collection_address TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_owns_collection BOOLEAN;
BEGIN
  -- Get user_id from wallet address
  SELECT id INTO v_user_id
  FROM users
  WHERE LOWER(wallet_address) = LOWER(p_wallet_address);
  
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;
  
  -- Check if user owns the collection in user_contracts
  SELECT EXISTS (
    SELECT 1
    FROM user_contracts
    WHERE user_id = v_user_id
    AND LOWER(contract_address) = LOWER(p_collection_address)
  ) INTO v_owns_collection;
  
  RETURN v_owns_collection;
END;
$$;

COMMENT ON FUNCTION verify_collection_ownership IS
'Verifies if a wallet address owns a specific collection contract';

-- Create RPC function to get bootcamp signups for admin
CREATE OR REPLACE FUNCTION get_bootcamp_signups(
  p_limit INTEGER DEFAULT 100,
  p_offset INTEGER DEFAULT 0,
  p_verified_only BOOLEAN DEFAULT NULL
)
RETURNS TABLE(
  id UUID,
  user_id UUID,
  wallet_address TEXT,
  display_name TEXT,
  avatar_url TEXT,
  full_name TEXT,
  discord_link TEXT,
  project_name TEXT,
  collection_address TEXT,
  collection_name TEXT,
  is_verified BOOLEAN,
  verified_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    bs.id,
    bs.user_id,
    bs.wallet_address,
    u.display_name,
    u.avatar_url,
    bs.full_name,
    bs.discord_link,
    bs.project_name,
    bs.collection_address,
    uc.contract_name as collection_name,
    bs.is_verified,
    bs.verified_at,
    bs.created_at
  FROM bootcamp_signups bs
  JOIN users u ON bs.user_id = u.id
  LEFT JOIN user_contracts uc ON LOWER(uc.contract_address) = LOWER(bs.collection_address)
  WHERE (p_verified_only IS NULL OR bs.is_verified = p_verified_only)
  ORDER BY bs.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

COMMENT ON FUNCTION get_bootcamp_signups IS
'Admin function to get all bootcamp signups with user details';

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_bootcamp_signups_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER bootcamp_signups_updated_at
  BEFORE UPDATE ON bootcamp_signups
  FOR EACH ROW
  EXECUTE FUNCTION update_bootcamp_signups_updated_at();

COMMENT ON TABLE bootcamp_signups IS
'Stores bootcamp participant signups with collection ownership verification';
