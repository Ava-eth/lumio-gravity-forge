-- Consolidate external_marketplace_items into marketplace_items
-- This creates a single source of truth for ALL marketplace listings

-- Step 1: Add marketplace_source column to marketplace_items if not exists
ALTER TABLE marketplace_items 
ADD COLUMN IF NOT EXISTS marketplace_source TEXT DEFAULT 'lumio_v2';

-- Step 2: Add list_id column for Open Market compatibility
ALTER TABLE marketplace_items 
ADD COLUMN IF NOT EXISTS list_id BIGINT;

-- Step 3: Migrate existing external_marketplace_items data to marketplace_items
INSERT INTO marketplace_items (
  contract_address,
  token_id,
  price,
  listing_type,
  seller_wallet_address,
  is_active,
  transaction_hash,
  created_at,
  updated_at,
  marketplace_source,
  list_id
)
SELECT 
  collection_address as contract_address,
  token_id::INTEGER as token_id,
  price,
  CASE 
    WHEN listing_type = 'fixed' THEN 'fixed_price'
    WHEN listing_type = 'auction' THEN 'auction'
    ELSE 'fixed_price'
  END as listing_type,
  seller_address as seller_wallet_address,
  is_active,
  transaction_hash,
  created_at,
  updated_at,
  'open_market' as marketplace_source,
  list_id
FROM external_marketplace_items
ON CONFLICT (contract_address, token_id) 
DO UPDATE SET
  price = EXCLUDED.price,
  is_active = EXCLUDED.is_active,
  seller_wallet_address = EXCLUDED.seller_wallet_address,
  updated_at = EXCLUDED.updated_at,
  marketplace_source = EXCLUDED.marketplace_source,
  list_id = EXCLUDED.list_id;

-- Step 4: Update floor price function to use single table
CREATE OR REPLACE FUNCTION calculate_external_collection_floor_price(p_collection_address TEXT)
RETURNS DECIMAL(20, 8)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_floor_price DECIMAL(20, 8);
BEGIN
  -- Get minimum price from marketplace_items (now contains ALL listings)
  SELECT MIN(price) INTO v_floor_price
  FROM marketplace_items
  WHERE LOWER(contract_address) = LOWER(p_collection_address)
    AND is_active = true
    AND listing_type = 'fixed_price'
    AND price > 0;
  
  RETURN COALESCE(v_floor_price, 0);
END;
$$;

-- Step 5: Create index for marketplace_source queries
CREATE INDEX IF NOT EXISTS idx_marketplace_items_source 
ON marketplace_items(marketplace_source);

-- Step 6: Create index for floor price queries
CREATE INDEX IF NOT EXISTS idx_marketplace_items_floor_price 
ON marketplace_items(contract_address, is_active, price) 
WHERE is_active = true AND price > 0;

-- Note: After verifying the migration works, you can drop external_marketplace_items table
-- DROP TABLE IF EXISTS external_marketplace_items;
