-- Step 1: First check for duplicates
SELECT token_id, contract_address, COUNT(*) as cnt
FROM marketplace_items
GROUP BY token_id, contract_address
HAVING COUNT(*) > 1;

-- Step 2: Delete ALL duplicates, keeping only ONE row per token (the newest)
DELETE FROM marketplace_items
WHERE id NOT IN (
  SELECT DISTINCT ON (token_id, contract_address) id
  FROM marketplace_items
  ORDER BY token_id, contract_address, created_at DESC
);

-- Step 3: Now update nft_metadata
UPDATE nft_metadata
SET is_listed = true, last_synced_at = NOW()
WHERE LOWER(owner_address) = LOWER('0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473');

-- Step 4: Re-activate the remaining marketplace items
UPDATE marketplace_items
SET is_active = true, updated_at = NOW()
WHERE (LOWER(contract_address), token_id) IN (
  SELECT LOWER(collection_address), token_id
  FROM nft_metadata 
  WHERE LOWER(owner_address) = LOWER('0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473')
);

-- Verify
SELECT contract_address, token_id, is_active, price FROM marketplace_items WHERE is_active = true;
