-- Fix the update_user_stats_cache function with proper LOWER() comparisons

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
  -- Get unique collection addresses owned by user
  FOR v_nft_collection_stats IN
    SELECT 
      LOWER(collection_address) as collection_address,
      COUNT(*) as nft_count
    FROM nft_enriched_view
    WHERE LOWER(owner_address) = user_wallet_address
    GROUP BY LOWER(collection_address)
  LOOP
    -- Get floor price from active marketplace listings
    -- Check BOTH marketplace_items (Lumio) AND external_marketplace_items (Open Market)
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
    END IF;
  END LOOP;
  
  -- Get followers count
  SELECT COUNT(*) INTO v_followers_count
  FROM user_follows
  WHERE following_id = v_user_id;
  
  -- Update user record
  UPDATE users
  SET 
    cached_portfolio_value = v_portfolio_value,
    cached_followers_count = v_followers_count,
    stats_last_updated_at = NOW()
  WHERE id = v_user_id;
  
  RAISE NOTICE 'Updated stats for %: portfolio=%, followers=%', user_wallet_address, v_portfolio_value, v_followers_count;
  
END;
$$;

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
  
  -- Return the updated stats
  SELECT json_build_object(
    'portfolio_value', cached_portfolio_value,
    'followers', cached_followers_count,
    'last_updated', stats_last_updated_at
  ) INTO v_result
  FROM users
  WHERE LOWER(wallet_address) = LOWER(user_wallet);
  
  RETURN v_result;
END;
$$;
