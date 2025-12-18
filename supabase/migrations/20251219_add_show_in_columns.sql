-- ============================================================================
-- ADD SEPARATE PRIORITY COLUMNS FOR EACH HOMEPAGE SECTION
-- ============================================================================
-- This migration adds separate priority columns for New Collections carousel,
-- Hot Collections carousel, and Stats Table - allowing independent ordering
-- ============================================================================

-- Add section-specific priority columns to external_collection_settings
ALTER TABLE external_collection_settings
ADD COLUMN IF NOT EXISTS new_priority INTEGER DEFAULT NULL,
ADD COLUMN IF NOT EXISTS hot_priority INTEGER DEFAULT NULL,
ADD COLUMN IF NOT EXISTS stats_priority INTEGER DEFAULT NULL;

-- Add section-specific priority columns to user_contracts (for Lumio Factory collections)
ALTER TABLE user_contracts
ADD COLUMN IF NOT EXISTS new_priority INTEGER DEFAULT NULL,
ADD COLUMN IF NOT EXISTS hot_priority INTEGER DEFAULT NULL,
ADD COLUMN IF NOT EXISTS stats_priority INTEGER DEFAULT NULL;

-- Create indexes for filtering (only index non-null values)
CREATE INDEX IF NOT EXISTS idx_external_collection_settings_new_priority
ON external_collection_settings(new_priority ASC)
WHERE new_priority IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_external_collection_settings_hot_priority
ON external_collection_settings(hot_priority ASC)
WHERE hot_priority IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_external_collection_settings_stats_priority
ON external_collection_settings(stats_priority ASC)
WHERE stats_priority IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_contracts_new_priority
ON user_contracts(new_priority ASC)
WHERE new_priority IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_contracts_hot_priority
ON user_contracts(hot_priority ASC)
WHERE hot_priority IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_contracts_stats_priority
ON user_contracts(stats_priority ASC)
WHERE stats_priority IS NOT NULL;

-- Comments
COMMENT ON COLUMN external_collection_settings.new_priority IS 
'Priority/order in New Collections carousel. NULL = not shown, lower number = higher position';

COMMENT ON COLUMN external_collection_settings.hot_priority IS 
'Priority/order in Hot Collections carousel. NULL = not shown, lower number = higher position';

COMMENT ON COLUMN external_collection_settings.stats_priority IS 
'Priority/order in Collection Stats table. NULL = not shown, lower number = higher position';

COMMENT ON COLUMN user_contracts.new_priority IS 
'Priority/order in New Collections carousel. NULL = not shown, lower number = higher position';

COMMENT ON COLUMN user_contracts.hot_priority IS 
'Priority/order in Hot Collections carousel. NULL = not shown, lower number = higher position';

COMMENT ON COLUMN user_contracts.stats_priority IS 
'Priority/order in Collection Stats table. NULL = not shown, lower number = higher position';

-- Update the unified view to include section-specific priorities
CREATE OR REPLACE VIEW homepage_collections_priority AS
SELECT 
  uc.contract_address,
  uc.contract_name AS collection_name,
  uc.contract_symbol AS collection_symbol,
  COALESCE(uc.homepage_priority, 0) AS homepage_priority,
  uc.new_priority,
  uc.hot_priority,
  uc.stats_priority,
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
  ecs.new_priority,
  ecs.hot_priority,
  ecs.stats_priority,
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
