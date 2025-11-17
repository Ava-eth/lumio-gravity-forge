-- ============================================================================
-- Fix Marketplace Activity Addresses
-- ============================================================================
-- Problem: When NFTs are sold through the marketplace, the seller_address
-- in the activities table is being set to the marketplace contract address
-- or random viewer's wallet instead of the actual NFT owner who listed it.
--
-- This causes the marketplace contract or wrong users to get credit for sales
-- in the users.nfts_sold statistics.
--
-- Solution:
-- 1. Identify activities where seller_address doesn't match the actual NFT owner
-- 2. Look up the correct seller from marketplace_items table
-- 3. Update activities with correct seller addresses
-- 4. Recalculate user statistics
-- ============================================================================

DO $$
DECLARE
  rows_fixed INTEGER;
BEGIN
  RAISE NOTICE 'Starting marketplace activity address fix...';
  
  -- Fix sale activities where seller_address is wrong
  -- Match with marketplace_items to find the correct seller
  WITH correct_sellers AS (
    SELECT 
      a.activity_id,
      mi.seller_wallet_address as correct_seller
    FROM activities a
    LEFT JOIN marketplace_items mi 
      ON LOWER(a.collection_address) = LOWER(mi.contract_address)
      AND a.token_id = mi.token_id
    WHERE a.activity_type IN ('sale', 'purchase')
      AND a.seller_address IS NOT NULL
      AND mi.seller_wallet_address IS NOT NULL
      -- Only fix if they don't match
      AND LOWER(a.seller_address) != LOWER(mi.seller_wallet_address)
      -- Don't fix if seller_address looks like zero address
      AND a.seller_address NOT LIKE '0x00000000%'
  )
  UPDATE activities a
  SET 
    seller_address = cs.correct_seller,
    updated_at = NOW()
  FROM correct_sellers cs
  WHERE a.activity_id = cs.activity_id;
  
  GET DIAGNOSTICS rows_fixed = ROW_COUNT;
  RAISE NOTICE 'Fixed % activities with incorrect seller addresses', rows_fixed;
  
  -- Also check for activities where seller_address matches marketplace contract
  -- (This happens when the marketplace contract address gets recorded instead of the user)
  UPDATE activities
  SET 
    seller_address = NULL,
    updated_at = NOW()
  WHERE activity_type IN ('sale', 'purchase')
    AND LOWER(seller_address) IN (
      LOWER('0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473'), -- Current Lumio Marketplace
      LOWER('0x8Aa4264b11dDceb272DE50CE5792D3B299845184'), -- TheOpenMarket (old)
      LOWER('0x0000000000000000000000000000000000000000')  -- Zero address
    );
  
  GET DIAGNOSTICS rows_fixed = ROW_COUNT;
  RAISE NOTICE 'Cleared % activities with marketplace/zero addresses', rows_fixed;
  
  RAISE NOTICE 'Recalculating user statistics...';
  
  -- Recalculate nfts_sold and nfts_bought for all users
  WITH user_sales AS (
    SELECT 
      LOWER(seller_address) as wallet,
      COUNT(*) as sales_count
    FROM activities
    WHERE activity_type IN ('sale', 'auction_completed')
      AND seller_address IS NOT NULL
      AND seller_address NOT LIKE '0x00000000%'
    GROUP BY LOWER(seller_address)
  ),
  user_purchases AS (
    SELECT 
      LOWER(buyer_address) as wallet,
      COUNT(*) as purchases_count
    FROM activities
    WHERE activity_type IN ('purchase', 'auction_completed')
      AND buyer_address IS NOT NULL
      AND buyer_address NOT LIKE '0x00000000%'
    GROUP BY LOWER(buyer_address)
  )
  UPDATE users u
  SET 
    nfts_sold = COALESCE(us.sales_count, 0),
    nfts_bought = COALESCE(up.purchases_count, 0),
    updated_at = NOW()
  FROM user_sales us
  FULL OUTER JOIN user_purchases up ON us.wallet = up.wallet
  WHERE LOWER(u.wallet_address) = COALESCE(us.wallet, up.wallet);
  
  GET DIAGNOSTICS rows_fixed = ROW_COUNT;
  RAISE NOTICE 'Updated statistics for % users', rows_fixed;
  
  RAISE NOTICE 'Marketplace activity address fix complete!';
END $$;

-- Add a comment explaining the fix
COMMENT ON COLUMN activities.seller_address IS 
  'Wallet address of the NFT seller. Should be the actual NFT owner who listed it, NOT the marketplace contract address. Fixed 2025-11-17.';

COMMENT ON COLUMN activities.buyer_address IS 
  'Wallet address of the NFT buyer. Should be the actual buyer who purchased it, NOT the marketplace contract address.';
