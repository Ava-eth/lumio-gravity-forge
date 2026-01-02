-- Fix user stats cache calculation functions
-- Run this directly in Supabase SQL Editor

-- Drop and recreate the single user update function
CREATE OR REPLACE FUNCTION update_user_stats_cache(user_wallet_address TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_portfolio_value NUMERIC := 0;
  v_followers_count INTEGER := 0;
  v_nft_collection_stats RECORD;
  v_floor_price NUMERIC;
BEGIN
  -- Normalize wallet address to lowercase
  user_wallet_address := LOWER(user_wallet_address);
  
  -- Get user ID
  SELECT id INTO v_user_id
  FROM users
  WHERE LOWER(wallet_address) = user_wallet_address;
  
  IF v_user_id IS NULL THEN
    RAISE NOTICE 'User not found: %', user_wallet_address;
    RETURN;
  END IF;
  
  -- Calculate portfolio value using floor prices
  FOR v_nft_collection_stats IN
    SELECT 
      LOWER(collection_address) as collection_address,
      COUNT(*) as nft_count
    FROM nft_enriched_view
    WHERE LOWER(owner_address) = user_wallet_address
    GROUP BY LOWER(collection_address)
  LOOP
    -- Get floor price from marketplace_items (contract_address column)
    SELECT MIN(price) INTO v_floor_price
    FROM (
      SELECT price FROM marketplace_items 
      WHERE LOWER(contract_address) = v_nft_collection_stats.collection_address
        AND is_active = true
        AND price > 0
      UNION ALL
      SELECT price FROM external_marketplace_items
      WHERE LOWER(collection_address) = v_nft_collection_stats.collection_address
        AND is_active = true
        AND price > 0
    ) combined_listings;
    
    -- Add to portfolio value
    IF v_floor_price IS NOT NULL AND v_floor_price > 0 THEN
      v_portfolio_value := v_portfolio_value + (v_floor_price * v_nft_collection_stats.nft_count);
      RAISE NOTICE 'Collection %: % NFTs × % G = % G', 
        v_nft_collection_stats.collection_address, 
        v_nft_collection_stats.nft_count, 
        v_floor_price,
        (v_floor_price * v_nft_collection_stats.nft_count);
    END IF;
  END LOOP;
  
  -- Get followers count
  SELECT COUNT(*) INTO v_followers_count
  FROM user_follows
  WHERE following_id = v_user_id;
  
  RAISE NOTICE 'Updating % - Portfolio: % G, Followers: %', user_wallet_address, v_portfolio_value, v_followers_count;
  
  -- Update user record
  UPDATE users
  SET 
    cached_portfolio_value = v_portfolio_value,
    cached_followers_count = v_followers_count,
    stats_last_updated_at = NOW()
  WHERE id = v_user_id;
  
END;
$$;

-- Drop and recreate the RPC function
CREATE OR REPLACE FUNCTION refresh_user_stats(user_wallet TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSON;
BEGIN
  -- Call the update function
  PERFORM update_user_stats_cache(user_wallet);
  
  -- Return updated stats
  SELECT json_build_object(
    'wallet_address', wallet_address,
    'cached_portfolio_value', cached_portfolio_value,
    'cached_followers_count', cached_followers_count,
    'stats_last_updated_at', stats_last_updated_at
  ) INTO v_result
  FROM users
  WHERE LOWER(wallet_address) = LOWER(user_wallet);
  
  RETURN v_result;
END;
$$;

-- Test with your wallet
SELECT refresh_user_stats('0xb38d03ec41c4381aa8df782903901ef1146dada7');
