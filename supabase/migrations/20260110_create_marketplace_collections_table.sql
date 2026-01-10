-- ============================================================================
-- Unified Marketplace Collections Table
-- Stores both Lumio Factory collections and External Gravity collections
-- with pre-computed stats for fast sorting and display
-- ============================================================================

-- Create the unified collections table
CREATE TABLE IF NOT EXISTS marketplace_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL UNIQUE,
  collection_name TEXT NOT NULL,
  collection_symbol TEXT,
  collection_image TEXT,
  collection_type TEXT NOT NULL CHECK (collection_type IN ('lumio_factory', 'external')),
  
  -- Stats fields (updated periodically)
  floor_price DECIMAL(20, 8) DEFAULT 0,
  total_volume DECIMAL(20, 8) DEFAULT 0,
  volume_1h DECIMAL(20, 8) DEFAULT 0,
  volume_24h DECIMAL(20, 8) DEFAULT 0,
  volume_7d DECIMAL(20, 8) DEFAULT 0,
  volume_change_24h DECIMAL(10, 2) DEFAULT 0,
  volume_change_7d DECIMAL(10, 2) DEFAULT 0,
  
  total_supply INTEGER DEFAULT 0,
  total_holders INTEGER DEFAULT 0,
  unique_holders INTEGER DEFAULT 0, -- For external collections compatibility
  total_sales INTEGER DEFAULT 0,
  sales_1h INTEGER DEFAULT 0,
  sales_24h INTEGER DEFAULT 0,
  sales_7d INTEGER DEFAULT 0,
  listed_count INTEGER DEFAULT 0,
  
  avg_price DECIMAL(20, 8) DEFAULT 0,
  highest_sale DECIMAL(20, 8) DEFAULT 0,
  
  -- Metadata
  is_verified BOOLEAN DEFAULT FALSE,
  is_featured BOOLEAN DEFAULT FALSE,
  category TEXT,
  deployer_address TEXT,
  
  -- Priority (for sorting)
  collection_page_priority INTEGER DEFAULT 0,
  
  -- Activity tier (pre-computed for faster sorting)
  is_active BOOLEAN GENERATED ALWAYS AS (floor_price > 0 AND GREATEST(total_holders, unique_holders) > 5) STORED,
  
  -- Timestamps
  first_seen_at TIMESTAMPTZ DEFAULT NOW(),
  last_synced_at TIMESTAMPTZ DEFAULT NOW(),
  stats_updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for fast sorting and filtering
CREATE INDEX IF NOT EXISTS idx_marketplace_collections_address ON marketplace_collections(collection_address);
CREATE INDEX IF NOT EXISTS idx_marketplace_collections_type ON marketplace_collections(collection_type);
CREATE INDEX IF NOT EXISTS idx_marketplace_collections_category ON marketplace_collections(category);
CREATE INDEX IF NOT EXISTS idx_marketplace_collections_verified ON marketplace_collections(is_verified);

-- Composite index for the 3-tier sorting system:
-- 1. Activity tier (is_active)
-- 2. Priority (collection_page_priority DESC)
-- 3. Various sort fields
CREATE INDEX IF NOT EXISTS idx_marketplace_collections_sorting 
  ON marketplace_collections(is_active DESC, collection_page_priority DESC, volume_24h DESC, floor_price DESC);

-- Index for time-based queries
CREATE INDEX IF NOT EXISTS idx_marketplace_collections_updated ON marketplace_collections(last_synced_at);

-- Enable RLS
ALTER TABLE marketplace_collections ENABLE ROW LEVEL SECURITY;

-- Public read access (anyone can view collections)
CREATE POLICY "Public can view all collections"
  ON marketplace_collections
  FOR SELECT
  USING (true);

-- Only authenticated users can insert/update (via edge functions)
CREATE POLICY "Service role can manage collections"
  ON marketplace_collections
  FOR ALL
  USING (auth.role() = 'service_role');

-- ============================================================================
-- Function: Sync Lumio Factory Collection
-- Called when user_contracts are created/updated
-- ============================================================================
CREATE OR REPLACE FUNCTION sync_lumio_factory_collection()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert or update the collection in marketplace_collections
  INSERT INTO marketplace_collections (
    collection_address,
    collection_name,
    collection_symbol,
    collection_image,
    collection_type,
    total_supply,
    is_verified,
    is_featured,
    category,
    deployer_address,
    first_seen_at,
    last_synced_at,
    updated_at
  )
  VALUES (
    NEW.contract_address,
    NEW.contract_name,
    NEW.contract_symbol,
    NEW.display_image,
    'lumio_factory',
    NEW.max_supply,
    NEW.is_verified,
    NEW.is_featured,
    NEW.category,
    NEW.user_id, -- creator wallet
    NEW.deployed_at,
    NOW(),
    NOW()
  )
  ON CONFLICT (collection_address) 
  DO UPDATE SET
    collection_name = EXCLUDED.collection_name,
    collection_symbol = EXCLUDED.collection_symbol,
    collection_image = EXCLUDED.collection_image,
    total_supply = EXCLUDED.total_supply,
    is_verified = EXCLUDED.is_verified,
    is_featured = EXCLUDED.is_featured,
    category = EXCLUDED.category,
    last_synced_at = NOW(),
    updated_at = NOW();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for user_contracts
DROP TRIGGER IF EXISTS trigger_sync_lumio_factory_collection ON user_contracts;
CREATE TRIGGER trigger_sync_lumio_factory_collection
  AFTER INSERT OR UPDATE ON user_contracts
  FOR EACH ROW
  WHEN (NEW.is_public = true)
  EXECUTE FUNCTION sync_lumio_factory_collection();

-- ============================================================================
-- Function: Get Sorted Collections (replaces client-side sorting)
-- ============================================================================
CREATE OR REPLACE FUNCTION get_sorted_marketplace_collections(
  sort_field TEXT DEFAULT 'volume_24h',
  sort_direction TEXT DEFAULT 'desc',
  filter_category TEXT DEFAULT NULL,
  filter_verified BOOLEAN DEFAULT NULL,
  limit_count INTEGER DEFAULT 50,
  offset_count INTEGER DEFAULT 0
)
RETURNS TABLE (
  collection_address TEXT,
  collection_name TEXT,
  collection_symbol TEXT,
  collection_image TEXT,
  collection_type TEXT,
  floor_price DECIMAL,
  total_volume DECIMAL,
  volume_1h DECIMAL,
  volume_24h DECIMAL,
  volume_7d DECIMAL,
  volume_change_24h DECIMAL,
  volume_change_7d DECIMAL,
  total_supply INTEGER,
  total_holders INTEGER,
  unique_holders INTEGER,
  total_sales INTEGER,
  sales_1h INTEGER,
  sales_24h INTEGER,
  sales_7d INTEGER,
  listed_count INTEGER,
  avg_price DECIMAL,
  highest_sale DECIMAL,
  is_verified BOOLEAN,
  is_featured BOOLEAN,
  category TEXT,
  collection_page_priority INTEGER,
  is_active BOOLEAN,
  last_synced_at TIMESTAMPTZ
) AS $$
DECLARE
  order_clause TEXT;
BEGIN
  -- Build dynamic ORDER BY clause based on 3-tier sorting:
  -- 1. Activity tier (is_active DESC)
  -- 2. Priority (collection_page_priority DESC)
  -- 3. User's selected field
  order_clause := format(
    'ORDER BY is_active DESC, collection_page_priority DESC, %I %s',
    sort_field,
    CASE WHEN sort_direction = 'desc' THEN 'DESC' ELSE 'ASC' END
  );

  -- Return sorted and filtered results
  RETURN QUERY EXECUTE format('
    SELECT 
      mc.collection_address,
      mc.collection_name,
      mc.collection_symbol,
      mc.collection_image,
      mc.collection_type,
      mc.floor_price,
      mc.total_volume,
      mc.volume_1h,
      mc.volume_24h,
      mc.volume_7d,
      mc.volume_change_24h,
      mc.volume_change_7d,
      mc.total_supply,
      mc.total_holders,
      mc.unique_holders,
      mc.total_sales,
      mc.sales_1h,
      mc.sales_24h,
      mc.sales_7d,
      mc.listed_count,
      mc.avg_price,
      mc.highest_sale,
      mc.is_verified,
      mc.is_featured,
      mc.category,
      mc.collection_page_priority,
      mc.is_active,
      mc.last_synced_at
    FROM marketplace_collections mc
    WHERE 1=1
      AND ($1::TEXT IS NULL OR mc.category = $1)
      AND ($2::BOOLEAN IS NULL OR mc.is_verified = $2)
    %s
    LIMIT $3 OFFSET $4
  ', order_clause)
  USING filter_category, filter_verified, limit_count, offset_count;
END;
$$ LANGUAGE plpgsql STABLE;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_sorted_marketplace_collections TO authenticated, anon;

-- ============================================================================
-- Initial sync: Copy existing Lumio Factory collections
-- ============================================================================
INSERT INTO marketplace_collections (
  collection_address,
  collection_name,
  collection_symbol,
  collection_image,
  collection_type,
  total_supply,
  is_verified,
  is_featured,
  category,
  deployer_address,
  first_seen_at,
  last_synced_at
)
SELECT 
  contract_address,
  contract_name,
  contract_symbol,
  display_image,
  'lumio_factory',
  max_supply,
  is_verified,
  is_featured,
  category,
  user_id,
  deployed_at,
  NOW()
FROM user_contracts
WHERE is_public = true
ON CONFLICT (collection_address) DO NOTHING;

-- ============================================================================
-- Comments for documentation
-- ============================================================================
COMMENT ON TABLE marketplace_collections IS 'Unified table for both Lumio Factory and External Gravity collections with pre-computed stats';
COMMENT ON COLUMN marketplace_collections.is_active IS 'Pre-computed: true if floor_price > 0 AND owners > 5';
COMMENT ON COLUMN marketplace_collections.collection_page_priority IS 'Sorting priority: 1000+ Official, 100-999 Featured, 0-99 Community';
COMMENT ON FUNCTION get_sorted_marketplace_collections IS 'Returns sorted collections using 3-tier system: activity > priority > sort_field';
