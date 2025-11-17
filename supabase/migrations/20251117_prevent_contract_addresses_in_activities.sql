-- ============================================================================
-- Prevent Contract Addresses in Activity Seller/Buyer Fields
-- ============================================================================
-- Problem: Marketplace contract addresses are appearing in seller_address 
-- and buyer_address fields in the activities table, which corrupts user stats.
--
-- Solution:
-- 1. Create a trigger to block insertions with contract addresses
-- 2. Clean up existing bad data
-- 3. Add constraints to prevent future issues
-- ============================================================================

-- Create function to validate activity addresses
CREATE OR REPLACE FUNCTION validate_activity_addresses()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  marketplace_contracts TEXT[] := ARRAY[
    '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473', -- Current Lumio Marketplace
    '0x8aa4264b11ddceb272de50ce5792d3b299845184'  -- TheOpenMarket (old)
  ];
BEGIN
  -- Validate seller_address
  IF NEW.seller_address IS NOT NULL THEN
    -- Block zero address
    IF LOWER(NEW.seller_address) LIKE '0x00000000%' THEN
      RAISE WARNING 'Blocked activity insert: seller_address is zero address';
      NEW.seller_address := NULL;
    END IF;
    
    -- Block marketplace contract addresses
    IF LOWER(NEW.seller_address) = ANY(marketplace_contracts) THEN
      RAISE WARNING 'Blocked activity insert: seller_address is marketplace contract (%)%', 
        NEW.seller_address, 
        CASE 
          WHEN NEW.transaction_hash IS NOT NULL THEN ' [tx: ' || NEW.transaction_hash || ']'
          ELSE ''
        END;
      NEW.seller_address := NULL;
    END IF;
  END IF;
  
  -- Validate buyer_address
  IF NEW.buyer_address IS NOT NULL THEN
    -- Block zero address
    IF LOWER(NEW.buyer_address) LIKE '0x00000000%' THEN
      RAISE WARNING 'Blocked activity insert: buyer_address is zero address';
      NEW.buyer_address := NULL;
    END IF;
    
    -- Block marketplace contract addresses
    IF LOWER(NEW.buyer_address) = ANY(marketplace_contracts) THEN
      RAISE WARNING 'Blocked activity insert: buyer_address is marketplace contract (%)%', 
        NEW.buyer_address,
        CASE 
          WHEN NEW.transaction_hash IS NOT NULL THEN ' [tx: ' || NEW.transaction_hash || ']'
          ELSE ''
        END;
      NEW.buyer_address := NULL;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger to validate addresses on insert/update
DROP TRIGGER IF EXISTS validate_activity_addresses_trigger ON activities;
CREATE TRIGGER validate_activity_addresses_trigger
  BEFORE INSERT OR UPDATE ON activities
  FOR EACH ROW
  EXECUTE FUNCTION validate_activity_addresses();

COMMENT ON FUNCTION validate_activity_addresses() IS 
  'Prevents marketplace contract addresses and zero addresses from being inserted into seller_address or buyer_address fields. Sets them to NULL instead to avoid corrupting user statistics.';

-- ============================================================================
-- Clean up existing bad data
-- ============================================================================

DO $$
DECLARE
  rows_cleaned INTEGER;
BEGIN
  RAISE NOTICE 'Cleaning up activities with contract addresses in seller/buyer fields...';
  
  -- Clean seller_address
  UPDATE activities
  SET seller_address = NULL
  WHERE LOWER(seller_address) IN (
    '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473', -- Current Lumio Marketplace
    '0x8aa4264b11ddceb272de50ce5792d3b299845184'  -- TheOpenMarket (old)
  )
  OR seller_address LIKE '0x00000000%';
  
  GET DIAGNOSTICS rows_cleaned = ROW_COUNT;
  RAISE NOTICE 'Cleaned % activities with bad seller_address', rows_cleaned;
  
  -- Clean buyer_address
  UPDATE activities
  SET buyer_address = NULL
  WHERE LOWER(buyer_address) IN (
    '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473', -- Current Lumio Marketplace
    '0x8aa4264b11ddceb272de50ce5792d3b299845184'  -- TheOpenMarket (old)
  )
  OR buyer_address LIKE '0x00000000%';
  
  GET DIAGNOSTICS rows_cleaned = ROW_COUNT;
  RAISE NOTICE 'Cleaned % activities with bad buyer_address', rows_cleaned;
  
  -- Remove marketplace contract from users table if it exists
  DELETE FROM users
  WHERE LOWER(wallet_address) IN (
    '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
    '0x8aa4264b11ddceb272de50ce5792d3b299845184'
  );
  
  GET DIAGNOSTICS rows_cleaned = ROW_COUNT;
  RAISE NOTICE 'Removed % marketplace contract entries from users table', rows_cleaned;
  
  RAISE NOTICE 'Recalculating user statistics after cleanup...';
  
  -- Recalculate nfts_sold and nfts_bought for all users
  WITH user_sales AS (
    SELECT 
      LOWER(seller_address) as wallet,
      COUNT(*) as sales_count
    FROM activities
    WHERE activity_type IN ('sale', 'auction_completed')
      AND seller_address IS NOT NULL
      AND seller_address NOT LIKE '0x00000000%'
      AND LOWER(seller_address) NOT IN (
        '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
        '0x8aa4264b11ddceb272de50ce5792d3b299845184'
      )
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
      AND LOWER(buyer_address) NOT IN (
        '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
        '0x8aa4264b11ddceb272de50ce5792d3b299845184'
      )
    GROUP BY LOWER(buyer_address)
  )
  UPDATE users u
  SET 
    nfts_sold = COALESCE(us.sales_count, 0),
    nfts_bought = COALESCE(up.purchases_count, 0)
  FROM user_sales us
  FULL OUTER JOIN user_purchases up ON us.wallet = up.wallet
  WHERE LOWER(u.wallet_address) = COALESCE(us.wallet, up.wallet);
  
  GET DIAGNOSTICS rows_cleaned = ROW_COUNT;
  RAISE NOTICE 'Recalculated statistics for % users', rows_cleaned;
  
  RAISE NOTICE 'Cleanup complete! Future inserts with contract addresses will be blocked.';
END $$;
