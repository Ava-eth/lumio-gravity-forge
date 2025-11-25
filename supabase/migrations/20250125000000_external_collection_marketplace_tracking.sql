-- Enable marketplace tracking for external collections
-- Creates separate table for external collections to avoid conflicts with Lumio Factory NFTs

-- Create dedicated table for external collection marketplace items
CREATE TABLE IF NOT EXISTS external_marketplace_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL,
  token_id TEXT NOT NULL,
  price DECIMAL(20, 8),
  listing_type TEXT CHECK (listing_type IN ('fixed', 'auction')),
  listing_status TEXT DEFAULT 'active' CHECK (listing_status IN ('active', 'sold', 'cancelled')),
  seller_address TEXT NOT NULL,
  buyer_address TEXT,
  marketplace_name TEXT DEFAULT 'openmarket',
  is_active BOOLEAN DEFAULT true,
  transaction_hash TEXT,
  block_number BIGINT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(collection_address, token_id)
);

-- Enable RLS
ALTER TABLE external_marketplace_items ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "External marketplace items are viewable by everyone" 
ON external_marketplace_items 
FOR SELECT 
USING (true);

CREATE POLICY "Authenticated users can insert external marketplace items" 
ON external_marketplace_items 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Authenticated users can update external marketplace items" 
ON external_marketplace_items 
FOR UPDATE 
USING (true);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_external_marketplace_collection 
ON external_marketplace_items(collection_address);

CREATE INDEX IF NOT EXISTS idx_external_marketplace_active 
ON external_marketplace_items(is_active) 
WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_external_marketplace_listing_type 
ON external_marketplace_items(listing_type);

CREATE INDEX IF NOT EXISTS idx_external_marketplace_price 
ON external_marketplace_items(price) 
WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_external_marketplace_seller 
ON external_marketplace_items(seller_address);

CREATE INDEX IF NOT EXISTS idx_external_marketplace_block 
ON external_marketplace_items(block_number DESC);

-- Add collection_address and token_id to activities for external collections
ALTER TABLE activities 
ADD COLUMN IF NOT EXISTS collection_address TEXT,
ADD COLUMN IF NOT EXISTS token_id TEXT,
ADD COLUMN IF NOT EXISTS data_source TEXT DEFAULT 'blockchain' CHECK (data_source IN ('blockchain', 'indexer')),
ADD COLUMN IF NOT EXISTS seller_address TEXT,
ADD COLUMN IF NOT EXISTS buyer_address TEXT;

-- Index for external collection activity queries
CREATE INDEX IF NOT EXISTS idx_activities_collection_token 
ON activities(collection_address, token_id) 
WHERE collection_address IS NOT NULL;

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_external_marketplace_items_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_external_marketplace_items_updated_at
BEFORE UPDATE ON external_marketplace_items
FOR EACH ROW
EXECUTE FUNCTION update_external_marketplace_items_updated_at();

-- Note: collection_floor_price_cache already has collection_address column
-- We just need to ensure unique constraint and clean up duplicates

-- Remove duplicate collection_address entries before creating unique index
-- Keep the most recent entry for each collection_address
DELETE FROM collection_floor_price_cache
WHERE id IN (
  SELECT id
  FROM (
    SELECT id,
           ROW_NUMBER() OVER (PARTITION BY collection_address ORDER BY timestamp DESC, created_at DESC) as rn
    FROM collection_floor_price_cache
    WHERE collection_address IS NOT NULL
  ) t
  WHERE rn > 1
);

-- Index for external collection floor price lookups
-- Only create if it doesn't already exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE indexname = 'idx_floor_price_collection_address'
  ) THEN
    CREATE UNIQUE INDEX idx_floor_price_collection_address 
    ON collection_floor_price_cache(collection_address) 
    WHERE collection_address IS NOT NULL;
  END IF;
END $$;

-- Function to calculate floor price for external collections
CREATE OR REPLACE FUNCTION calculate_external_collection_floor_price(p_collection_address TEXT)
RETURNS DECIMAL(20, 8)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_floor_price DECIMAL(20, 8);
BEGIN
  SELECT MIN(price) INTO v_floor_price
  FROM external_marketplace_items
  WHERE collection_address = p_collection_address
    AND is_active = true
    AND listing_type = 'fixed'
    AND price > 0;
  
  RETURN COALESCE(v_floor_price, 0);
END;
$$;

-- Function to get marketplace items for external collection
CREATE OR REPLACE FUNCTION get_external_collection_marketplace_items(p_collection_address TEXT)
RETURNS TABLE (
  id UUID,
  collection_address TEXT,
  token_id TEXT,
  price DECIMAL(20, 8),
  listing_type TEXT,
  listing_status TEXT,
  is_active BOOLEAN,
  seller_address TEXT,
  buyer_address TEXT,
  marketplace_name TEXT,
  transaction_hash TEXT,
  block_number BIGINT,
  created_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    emi.id,
    emi.collection_address,
    emi.token_id,
    emi.price,
    emi.listing_type,
    emi.listing_status,
    emi.is_active,
    emi.seller_address,
    emi.buyer_address,
    emi.marketplace_name,
    emi.transaction_hash,
    emi.block_number,
    emi.created_at,
    emi.updated_at
  FROM external_marketplace_items emi
  WHERE emi.collection_address = p_collection_address
    AND emi.is_active = true
  ORDER BY emi.price ASC;
END;
$$;

-- Function to get collection stats including external marketplace data
CREATE OR REPLACE FUNCTION get_external_collection_stats(p_collection_address TEXT)
RETURNS TABLE (
  collection_address TEXT,
  total_listed BIGINT,
  floor_price DECIMAL(20, 8),
  total_volume DECIMAL(20, 8),
  avg_price DECIMAL(20, 8)
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p_collection_address,
    COUNT(*) FILTER (WHERE is_active = true) as total_listed,
    MIN(price) FILTER (WHERE is_active = true AND listing_type = 'fixed') as floor_price,
    SUM(price) FILTER (WHERE listing_status = 'sold') as total_volume,
    AVG(price) FILTER (WHERE is_active = true) as avg_price
  FROM external_marketplace_items
  WHERE collection_address = p_collection_address;
END;
$$;

-- Comments
COMMENT ON TABLE external_marketplace_items IS 
'Tracks marketplace listings for external Gravity collections (non-Lumio Factory). Data is indexed from OpenMarket contract events via client-side listener.';

COMMENT ON COLUMN external_marketplace_items.collection_address IS 
'Contract address of the external NFT collection (e.g., Galxe, Shard Awakening, etc.)';

COMMENT ON COLUMN external_marketplace_items.marketplace_name IS 
'Marketplace platform: openmarket (TheOpenMarket contract), or future third-party marketplaces';
