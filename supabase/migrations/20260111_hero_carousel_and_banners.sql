-- Add hero_priority and banner_image columns for Hero Carousel feature
-- This allows collections to have custom banners and be featured in the hero carousel

-- Add banner_image column to user_contracts (Lumio Factory collections)
ALTER TABLE user_contracts 
ADD COLUMN IF NOT EXISTS banner_image TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS hero_priority INTEGER DEFAULT NULL;

-- Add banner_image column to external_collection_settings (external collections)
ALTER TABLE external_collection_settings 
ADD COLUMN IF NOT EXISTS banner_image TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS hero_priority INTEGER DEFAULT NULL;

-- Add indexes for hero_priority for efficient ordering
CREATE INDEX IF NOT EXISTS idx_user_contracts_hero_priority
ON user_contracts(hero_priority ASC)
WHERE hero_priority IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_external_collection_settings_hero_priority
ON external_collection_settings(hero_priority ASC)
WHERE hero_priority IS NOT NULL;

-- Add comments for documentation
COMMENT ON COLUMN user_contracts.banner_image IS 'Custom banner image URL for collection (used in hero carousel)';
COMMENT ON COLUMN user_contracts.hero_priority IS 'Priority order for homepage hero carousel (lower = higher priority). NULL = not in hero carousel.';

COMMENT ON COLUMN external_collection_settings.banner_image IS 'Custom banner image URL for collection (used in hero carousel)';
COMMENT ON COLUMN external_collection_settings.hero_priority IS 'Priority order for homepage hero carousel (lower = higher priority). NULL = not in hero carousel.';

-- Update get_user_contracts_with_stats to include banner_image
DROP FUNCTION IF EXISTS public.get_user_contracts_with_stats(text);

CREATE OR REPLACE FUNCTION public.get_user_contracts_with_stats(user_wallet text) 
RETURNS TABLE(
  id uuid,
  user_id uuid,
  contract_address text,
  contract_name text,
  contract_symbol text,
  max_supply bigint,
  mint_price numeric,
  royalty_fee integer,
  deployment_tx_hash text,
  deployed_at timestamptz,
  is_verified boolean,
  total_minted bigint,
  display_image text,
  banner_image text,
  is_public boolean,
  base_uri text,
  mint_start_date timestamptz,
  mint_end_date timestamptz,
  is_featured boolean,
  category text,
  lp_minting_enabled boolean,
  lp_cost integer,
  created_at timestamptz,
  updated_at timestamptz,
  total_volume numeric,
  floor_price numeric,
  listed_count bigint
) LANGUAGE sql STABLE AS $$
  SELECT 
    uc.id,
    uc.user_id,
    uc.contract_address,
    uc.contract_name,
    uc.contract_symbol,
    uc.max_supply,
    uc.mint_price,
    uc.royalty_fee,
    uc.deployment_tx_hash,
    uc.deployed_at,
    uc.is_verified,
    uc.total_minted,
    uc.display_image,
    uc.banner_image,
    uc.is_public,
    uc.base_uri,
    uc.mint_start_date,
    uc.mint_end_date,
    uc.is_featured,
    uc.category,
    uc.lp_minting_enabled,
    uc.lp_cost,
    uc.created_at,
    uc.updated_at,
    COALESCE(stats.total_volume, 0) as total_volume,
    COALESCE(stats.floor_price, 0) as floor_price,
    COALESCE(stats.listed_count, 0) as listed_count
  FROM user_contracts uc
  LEFT JOIN LATERAL (
    SELECT 
      SUM(CASE WHEN a.activity_type = 'sale' THEN a.price ELSE 0 END) as total_volume,
      MIN(CASE WHEN nm.is_listed AND nm.price > 0 THEN nm.price END) as floor_price,
      COUNT(CASE WHEN nm.is_listed THEN 1 END) as listed_count
    FROM nft_metadata nm
    LEFT JOIN activities a ON a.collection_address = nm.collection_address
    WHERE nm.collection_address = uc.contract_address
  ) stats ON true
  WHERE uc.user_id IN (
    SELECT id FROM users WHERE LOWER(wallet_address) = LOWER(user_wallet)
  )
  ORDER BY uc.deployed_at DESC;
$$;
