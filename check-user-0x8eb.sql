-- Check if user 0x8eb27a7913e5617E6fbeea77ee3d0c5e19e0c1e6 exists and has data

-- Check users table
SELECT 'USERS TABLE' as table_name;
SELECT * FROM users 
WHERE LOWER(wallet_address) = LOWER('0x8eb27a7913e5617E6fbeea77ee3d0c5e19e0c1e6');

-- Check activities table (mint activities)
SELECT 'ACTIVITIES TABLE - MINT' as table_name;
SELECT * FROM activities 
WHERE LOWER(to_address) = LOWER('0x8eb27a7913e5617E6fbeea77ee3d0c5e19e0c1e6')
AND activity_type = 'mint'
ORDER BY created_at DESC;

-- Check all activities for this wallet
SELECT 'ACTIVITIES TABLE - ALL' as table_name;
SELECT activity_type, collection_address, token_id, created_at 
FROM activities 
WHERE LOWER(from_address) = LOWER('0x8eb27a7913e5617E6fbeea77ee3d0c5e19e0c1e6')
   OR LOWER(to_address) = LOWER('0x8eb27a7913e5617E6fbeea77ee3d0c5e19e0c1e6')
ORDER BY created_at DESC;

-- Check nft_metadata table
SELECT 'NFT_METADATA TABLE' as table_name;
SELECT * FROM nft_metadata 
WHERE LOWER(owner_address) = LOWER('0x8eb27a7913e5617E6fbeea77ee3d0c5e19e0c1e6')
ORDER BY created_at DESC;

-- Check nfts table
SELECT 'NFTS TABLE' as table_name;
SELECT * FROM nfts 
WHERE LOWER(owner_address) = LOWER('0x8eb27a7913e5617E6fbeea77ee3d0c5e19e0c1e6')
ORDER BY created_at DESC;

-- Check indexer state
SELECT 'INDEXER STATE' as table_name;
SELECT * FROM indexer_state ORDER BY last_processed_block DESC LIMIT 5;
