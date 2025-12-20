-- Fix floor price function to query from marketplace_items table
-- Run this in Supabase SQL Editor to fix homepage floor prices

CREATE OR REPLACE FUNCTION calculate_external_collection_floor_price(p_collection_address TEXT)
RETURNS DECIMAL(20, 8)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_floor_price DECIMAL(20, 8);
BEGIN
  -- Get minimum price from marketplace_items (consolidated table)
  SELECT MIN(price) INTO v_floor_price
  FROM marketplace_items
  WHERE LOWER(contract_address) = LOWER(p_collection_address)
    AND is_active = true
    AND listing_type = 'fixed_price'
    AND price > 0;
  
  RETURN COALESCE(v_floor_price, 0);
END;
$$;

-- Test the function with Fuglys collection
SELECT calculate_external_collection_floor_price('0x34018c5538c148166d106fd702526cd255081480') as fuglys_floor;
-- Expected result: 10000 G
