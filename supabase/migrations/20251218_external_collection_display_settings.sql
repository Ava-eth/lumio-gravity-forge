-- ============================================================================
-- EXTERNAL COLLECTION DISPLAY SETTINGS
-- ============================================================================
-- This migration creates a table to store display settings (priority, featured)
-- for external Gravity NFT collections that aren't in user_contracts
-- ============================================================================

-- Create table for external collection display settings
CREATE TABLE IF NOT EXISTS external_collection_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_address TEXT NOT NULL UNIQUE,
  collection_name TEXT NOT NULL,
  collection_symbol TEXT,
  homepage_priority INTEGER DEFAULT 0,  -- Priority for homepage display (New/Hot Collections)
  is_featured BOOLEAN DEFAULT false,
  is_official BOOLEAN DEFAULT false,    -- Lumio official partner collections
  deployer_address TEXT,                -- Original deployer (from Indexer API)
  profile_image TEXT,                   -- Cached collection image URL
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE external_collection_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "External collection settings are viewable by everyone"
ON external_collection_settings
FOR SELECT
USING (true);

CREATE POLICY "Only admins can insert external collection settings"
ON external_collection_settings
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM admin_wallets
    WHERE LOWER(wallet_address) = LOWER(auth.jwt()->>'wallet_address')
  )
);

CREATE POLICY "Only admins can update external collection settings"
ON external_collection_settings
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM admin_wallets
    WHERE LOWER(wallet_address) = LOWER(auth.jwt()->>'wallet_address')
  )
);

CREATE POLICY "Only admins can delete external collection settings"
ON external_collection_settings
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM admin_wallets
    WHERE LOWER(wallet_address) = LOWER(auth.jwt()->>'wallet_address')
  )
);

-- Alternative: Allow all authenticated for easier testing (remove for production)
-- CREATE POLICY "Authenticated users can manage external collection settings"
-- ON external_collection_settings
-- FOR ALL
-- USING (true)
-- WITH CHECK (true);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_external_collection_settings_priority
ON external_collection_settings(homepage_priority DESC)
WHERE homepage_priority > 0;

CREATE INDEX IF NOT EXISTS idx_external_collection_settings_featured
ON external_collection_settings(is_featured)
WHERE is_featured = true;

CREATE INDEX IF NOT EXISTS idx_external_collection_settings_address
ON external_collection_settings(contract_address);

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_external_collection_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_external_collection_settings_updated_at
BEFORE UPDATE ON external_collection_settings
FOR EACH ROW
EXECUTE FUNCTION update_external_collection_settings_updated_at();

-- Add homepage_priority column to user_contracts if not exists
-- This unifies priority handling for both Lumio Factory and external collections
ALTER TABLE user_contracts
ADD COLUMN IF NOT EXISTS homepage_priority INTEGER DEFAULT 0;

-- Index for homepage priority on user_contracts
CREATE INDEX IF NOT EXISTS idx_user_contracts_homepage_priority
ON user_contracts(homepage_priority DESC)
WHERE homepage_priority > 0;

-- Comments
COMMENT ON TABLE external_collection_settings IS 
'Stores display settings (priority, featured status) for external Gravity NFT collections. Used for homepage display ordering.';

COMMENT ON COLUMN external_collection_settings.homepage_priority IS 
'Priority for homepage display (New/Hot Collections). 1000+ = Official, 100-999 = Featured, 0-99 = Community';

COMMENT ON COLUMN external_collection_settings.is_official IS 
'Flag for Lumio official partner collections that should be prominently displayed';

COMMENT ON COLUMN user_contracts.homepage_priority IS 
'Priority for homepage display (New/Hot Collections). 1000+ = Official, 100-999 = Featured, 0-99 = Community';

-- Create a unified view for getting all collections with priority (for homepage)
CREATE OR REPLACE VIEW homepage_collections_priority AS
SELECT 
  uc.contract_address,
  uc.contract_name AS collection_name,
  uc.contract_symbol AS collection_symbol,
  COALESCE(uc.homepage_priority, 0) AS homepage_priority,
  uc.is_featured,
  true AS is_lumio_factory,
  false AS is_external,
  u.wallet_address AS deployer_address,
  NULL::TEXT AS profile_image,
  uc.deployed_at AS created_at
FROM user_contracts uc
LEFT JOIN users u ON uc.user_id = u.id
WHERE uc.is_public = true

UNION ALL

SELECT 
  ecs.contract_address,
  ecs.collection_name,
  ecs.collection_symbol,
  COALESCE(ecs.homepage_priority, 0) AS homepage_priority,
  ecs.is_featured,
  false AS is_lumio_factory,
  true AS is_external,
  ecs.deployer_address,
  ecs.profile_image,
  ecs.created_at
FROM external_collection_settings ecs;

-- Grant access to the view
GRANT SELECT ON homepage_collections_priority TO authenticated;
GRANT SELECT ON homepage_collections_priority TO anon;
