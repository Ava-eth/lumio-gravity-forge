-- Backfill marketplace_contract AND seller_wallet_address from nft_metadata
-- Run this in Supabase SQL Editor (bypasses RLS)

-- Step 1: Fix seller_wallet_address (should be nft_metadata.seller_address, NOT owner_address)
UPDATE marketplace_items mi
SET 
  seller_wallet_address = COALESCE(nm.seller_address, mi.seller_wallet_address),
  marketplace_contract = COALESCE(
    nm.marketplace_contract,
    CASE nm.owner_address
      WHEN '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473' THEN '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'
      WHEN '0x7626b51d7dc02d4ffe15336fcf26bacea2ff6140' THEN '0x7626b51d7dc02d4ffe15336fcf26bacea2ff6140'
      ELSE mi.marketplace_contract
    END
  )
FROM nft_metadata nm
WHERE mi.contract_address = nm.collection_address
  AND mi.token_id = nm.token_id
  AND mi.is_active = true
  AND (
    mi.marketplace_contract IS NULL 
    OR mi.seller_wallet_address IN ('0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473', '0x7626b51d7dc02d4ffe15336fcf26bacea2ff6140')
  );

-- Check results
SELECT 
  COUNT(*) FILTER (WHERE marketplace_contract IS NULL) as null_marketplace,
  COUNT(*) FILTER (WHERE marketplace_contract = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473') as v1_count,
  COUNT(*) FILTER (WHERE marketplace_contract = '0x7626b51d7dc02d4ffe15336fcf26bacea2ff6140') as v2_count,
  COUNT(*) FILTER (WHERE seller_wallet_address IN ('0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473', '0x7626b51d7dc02d4ffe15336fcf26bacea2ff6140')) as bad_sellers,
  COUNT(*) as total
FROM marketplace_items
WHERE is_active = true;
