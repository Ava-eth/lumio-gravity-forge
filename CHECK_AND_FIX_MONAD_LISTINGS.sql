-- ============================================================================
-- CHECK AND FIX: Monad Listings Not Showing in UI
-- ============================================================================
-- This will check if Monad listings are in marketplace_items and fix if missing
-- ============================================================================

-- STEP 1: Check what's in the database
SELECT '=== STEP 1: Check nft_metadata ===' as step;

SELECT 
  nm.collection_address,
  nm.token_id,
  nm.owner_address,
  nm.seller_address,
  nm.is_listed,
  nm.marketplace_contract,
  nm.price,
  uc.chain_id
FROM nft_metadata nm
LEFT JOIN user_contracts uc ON nm.collection_address = uc.contract_address
WHERE LOWER(nm.owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')  -- Monad Marketplace
   OR LOWER(nm.marketplace_contract) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc');

-- STEP 2: Check marketplace_items
SELECT '=== STEP 2: Check marketplace_items ===' as step;

SELECT 
  mi.contract_address,
  mi.token_id,
  mi.seller_wallet_address,
  mi.is_active,
  mi.chain_id,
  mi.price,
  mi.currency
FROM marketplace_items mi
WHERE mi.chain_id = 143  -- Monad
  AND mi.is_active = true;

-- STEP 3: Find the gap (NFTs in nft_metadata but not in marketplace_items)
SELECT '=== STEP 3: Find Missing Listings ===' as step;

SELECT 
  nm.collection_address,
  nm.token_id,
  nm.seller_address,
  nm.price,
  uc.chain_id,
  'MISSING FROM marketplace_items' as issue
FROM nft_metadata nm
LEFT JOIN user_contracts uc ON nm.collection_address = uc.contract_address
WHERE (
  LOWER(nm.owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
  OR LOWER(nm.marketplace_contract) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
)
AND nm.is_listed = true
AND NOT EXISTS (
  SELECT 1 FROM marketplace_items mi
  WHERE mi.contract_address = nm.collection_address
    AND mi.token_id = nm.token_id
    AND mi.is_active = true
);

-- STEP 4: FIX - Add unique constraint if missing
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'marketplace_items' 
    AND constraint_name = 'marketplace_items_contract_token_unique'
  ) THEN
    ALTER TABLE marketplace_items ALTER COLUMN nft_id DROP NOT NULL;
    ALTER TABLE marketplace_items 
    ADD CONSTRAINT marketplace_items_contract_token_unique 
    UNIQUE (contract_address, token_id);
    RAISE NOTICE '✅ Added unique constraint';
  ELSE
    RAISE NOTICE '✅ Unique constraint already exists';
  END IF;
END $$;

-- STEP 5: FIX - Insert missing Monad listings into marketplace_items
INSERT INTO marketplace_items (
  nft_id,
  seller_id,
  seller_wallet_address,
  marketplace_contract,
  price,
  currency,
  listing_type,
  is_active,
  token_id,
  contract_address,
  chain_id,
  created_at,
  updated_at
)
SELECT 
  NULL as nft_id,
  u.id as seller_id,
  nm.seller_address as seller_wallet_address,
  nm.marketplace_contract,
  COALESCE(nm.price, 0) as price,
  'MON' as currency,  -- Monad currency
  'fixed_price' as listing_type,
  true as is_active,
  nm.token_id,
  nm.collection_address as contract_address,
  143 as chain_id,  -- Monad chain ID
  COALESCE(nm.updated_at, NOW()) as created_at,
  NOW() as updated_at
FROM nft_metadata nm
LEFT JOIN user_contracts uc ON nm.collection_address = uc.contract_address
LEFT JOIN users u ON LOWER(u.wallet_address) = LOWER(nm.seller_address)
WHERE (
  LOWER(nm.owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
  OR LOWER(nm.marketplace_contract) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
)
AND nm.is_listed = true
AND nm.seller_address IS NOT NULL
AND NOT EXISTS (
  SELECT 1 FROM marketplace_items mi
  WHERE mi.contract_address = nm.collection_address
    AND mi.token_id = nm.token_id
)
ON CONFLICT (contract_address, token_id) 
DO UPDATE SET
  is_active = true,
  seller_wallet_address = EXCLUDED.seller_wallet_address,
  marketplace_contract = EXCLUDED.marketplace_contract,
  price = EXCLUDED.price,
  currency = 'MON',
  chain_id = 143,
  updated_at = NOW();

-- STEP 6: Verify the fix
SELECT '=== STEP 6: Verify Fix ===' as step;

SELECT 
  'Monad Listings in marketplace_items' as check_name,
  COUNT(*) as count
FROM marketplace_items
WHERE chain_id = 143
  AND is_active = true;

-- STEP 7: Show the fixed listings
SELECT '=== STEP 7: Show Monad Listings ===' as step;

SELECT 
  mi.contract_address,
  mi.token_id,
  mi.seller_wallet_address,
  mi.price,
  mi.currency,
  mi.chain_id,
  mi.is_active,
  nm.name as nft_name
FROM marketplace_items mi
LEFT JOIN nft_metadata nm 
  ON mi.contract_address = nm.collection_address 
  AND mi.token_id = nm.token_id
WHERE mi.chain_id = 143
  AND mi.is_active = true;

-- STEP 8: Final summary
SELECT '=== FINAL SUMMARY ===' as step;

SELECT 
  (SELECT COUNT(*) FROM marketplace_items WHERE chain_id = 143 AND is_active = true) as monad_listings,
  (SELECT COUNT(*) FROM marketplace_items WHERE chain_id = 1625 AND is_active = true) as gravity_listings,
  (SELECT COUNT(*) FROM nft_metadata WHERE is_listed = true AND owner_address = '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc') as monad_nfts_in_marketplace_contract;
