-- Check for duplicates in nft_metadata
SELECT 
    'nft_metadata duplicates' as table_name,
    collection_address,
    token_id,
    COUNT(*) as duplicate_count
FROM nft_metadata
GROUP BY collection_address, token_id
HAVING COUNT(*) > 1
ORDER BY duplicate_count DESC
LIMIT 10;

-- Check for duplicates in marketplace_items
SELECT 
    'marketplace_items duplicates' as table_name,
    contract_address,
    token_id,
    COUNT(*) as duplicate_count
FROM marketplace_items
GROUP BY contract_address, token_id
HAVING COUNT(*) > 1
ORDER BY duplicate_count DESC
LIMIT 10;

-- Check total counts
SELECT 'nft_metadata total' as info, COUNT(*) as count FROM nft_metadata;
SELECT 'marketplace_items total' as info, COUNT(*) as count FROM marketplace_items;
