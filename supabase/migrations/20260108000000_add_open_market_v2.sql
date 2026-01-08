-- TheOpenMarket V2 Migration
-- Adds support for tracking both V1 and V2 external marketplace contracts

-- Add marketplace_contract column to external_marketplace_items if not exists
ALTER TABLE external_marketplace_items 
ADD COLUMN IF NOT EXISTS marketplace_contract TEXT;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_external_marketplace_contract 
ON external_marketplace_items(marketplace_contract);

-- Backfill V1 listings (all existing openmarket listings are V1)
UPDATE external_marketplace_items
SET marketplace_contract = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184'
WHERE marketplace_name = 'openmarket' 
  AND marketplace_contract IS NULL
  AND is_active = true;

-- Add comment
COMMENT ON COLUMN external_marketplace_items.marketplace_contract IS 
'Contract address of the marketplace (V1: 0x8Aa4264b11dDceb272DE50CE5792D3B299845184, V2: new address after deployment)';

-- Update nft_metadata table (ensure marketplace_contract exists - should already exist from Lumio V1/V2)
-- This is for consistency when external NFTs are listed
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'nft_metadata' 
        AND column_name = 'marketplace_contract'
    ) THEN
        ALTER TABLE nft_metadata 
        ADD COLUMN marketplace_contract TEXT;
        
        CREATE INDEX IF NOT EXISTS idx_nft_metadata_marketplace_contract 
        ON nft_metadata(marketplace_contract);
        
        COMMENT ON COLUMN nft_metadata.marketplace_contract IS 
        'Contract address of the marketplace where NFT is listed (supports V1/V2 detection)';
    END IF;
END $$;

-- Create view for unified marketplace listings (combines V1 + V2)
CREATE OR REPLACE VIEW all_open_market_listings AS
SELECT 
    id,
    contract_address AS collection_address,
    token_id,
    seller_address,
    price,
    is_active,
    list_id,
    marketplace_contract,
    CASE 
        WHEN marketplace_contract = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184' THEN 'v1'
        ELSE 'v2'
    END AS marketplace_version,
    created_at,
    updated_at
FROM external_marketplace_items
WHERE marketplace_name = 'openmarket'
  AND is_active = true
ORDER BY created_at DESC;

COMMENT ON VIEW all_open_market_listings IS 
'Unified view of all active Open Market listings from both V1 and V2 contracts';

-- Function to get marketplace version for an external NFT
CREATE OR REPLACE FUNCTION get_open_market_version(
    p_collection_address TEXT,
    p_token_id BIGINT
)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_marketplace_contract TEXT;
BEGIN
    SELECT marketplace_contract
    INTO v_marketplace_contract
    FROM external_marketplace_items
    WHERE LOWER(contract_address) = LOWER(p_collection_address)
      AND token_id = p_token_id
      AND marketplace_name = 'openmarket'
      AND is_active = true
    ORDER BY created_at DESC
    LIMIT 1;
    
    IF v_marketplace_contract IS NULL THEN
        RETURN NULL;
    ELSIF v_marketplace_contract = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184' THEN
        RETURN 'v1';
    ELSE
        RETURN 'v2';
    END IF;
END;
$$;

COMMENT ON FUNCTION get_open_market_version IS 
'Returns marketplace version (v1/v2) for an external NFT listing, or NULL if not listed';

-- Statistics view for monitoring V1 vs V2 adoption
CREATE OR REPLACE VIEW open_market_stats AS
SELECT 
    COUNT(*) FILTER (WHERE marketplace_contract = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184') AS v1_active_listings,
    COUNT(*) FILTER (WHERE marketplace_contract != '0x8Aa4264b11dDceb272DE50CE5792D3B299845184' 
                      AND marketplace_contract IS NOT NULL) AS v2_active_listings,
    COUNT(*) AS total_active_listings,
    SUM(price) FILTER (WHERE marketplace_contract = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184') AS v1_total_value,
    SUM(price) FILTER (WHERE marketplace_contract != '0x8Aa4264b11dDceb272DE50CE5792D3B299845184' 
                       AND marketplace_contract IS NOT NULL) AS v2_total_value,
    COUNT(DISTINCT contract_address) AS unique_collections
FROM external_marketplace_items
WHERE marketplace_name = 'openmarket'
  AND is_active = true;

COMMENT ON VIEW open_market_stats IS 
'Real-time statistics comparing V1 and V2 Open Market adoption';

-- Grant permissions (adjust as needed for your Supabase setup)
GRANT SELECT ON all_open_market_listings TO anon, authenticated;
GRANT SELECT ON open_market_stats TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_open_market_version TO anon, authenticated;

-- Verification queries
DO $$
BEGIN
    RAISE NOTICE 'Migration complete! Verification:';
    RAISE NOTICE 'Total external marketplace items: %', (SELECT COUNT(*) FROM external_marketplace_items);
    RAISE NOTICE 'V1 listings: %', (SELECT COUNT(*) FROM external_marketplace_items 
        WHERE marketplace_contract = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184');
    RAISE NOTICE 'Null marketplace_contract: %', (SELECT COUNT(*) FROM external_marketplace_items 
        WHERE marketplace_contract IS NULL);
END $$;
