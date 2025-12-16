-- Check nft_metadata for NFTs that should be listed but aren't in marketplace_items
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.owner_address,
  nm.seller_address,
  nm.marketplace_contract,
  nm.price,
  nm.is_listed,
  CASE 
    WHEN mi.id IS NULL THEN 'MISSING from marketplace_items'
    ELSE 'EXISTS in marketplace_items'
  END as status
FROM nft_metadata nm
LEFT JOIN marketplace_items mi 
  ON mi.contract_address = nm.collection_address 
  AND mi.token_id = nm.token_id 
  AND mi.is_active = true
WHERE nm.is_listed = true
ORDER BY nm.collection_address, nm.token_id;

-- Count discrepancies
SELECT 
  COUNT(*) FILTER (WHERE nm.is_listed = true AND mi.id IS NULL) as missing_from_marketplace_items,
  COUNT(*) FILTER (WHERE nm.is_listed = true AND mi.id IS NOT NULL) as correctly_synced
FROM nft_metadata nm
LEFT JOIN marketplace_items mi 
  ON mi.contract_address = nm.collection_address 
  AND mi.token_id = nm.token_id 
  AND mi.is_active = true;
