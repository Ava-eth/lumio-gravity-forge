
-- Backfill missing user_contracts from deploy activities
INSERT INTO user_contracts (user_id, contract_address, contract_name, contract_symbol, deployment_tx_hash, max_supply, mint_price, royalty_fee)
SELECT 
  u.id as user_id,
  LOWER(a.collection_address) as contract_address,
  -- Parse name from nft_name format "Name (SYMBOL)"
  TRIM(SPLIT_PART(a.nft_name, '(', 1)) as contract_name,
  -- Parse symbol from nft_name format "Name (SYMBOL)"
  TRIM(REPLACE(SPLIT_PART(a.nft_name, '(', 2), ')', '')) as contract_symbol,
  a.transaction_hash as deployment_tx_hash,
  10000 as max_supply,  -- Default values since we don't have originals
  0.01 as mint_price,
  500 as royalty_fee  -- 5% in basis points
FROM activities a
JOIN users u ON LOWER(u.wallet_address) = LOWER(a.from_address)
WHERE a.activity_type = 'deploy'
  AND a.collection_address IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM user_contracts uc 
    WHERE LOWER(uc.contract_address) = LOWER(a.collection_address)
  )
ON CONFLICT (contract_address) DO NOTHING;
