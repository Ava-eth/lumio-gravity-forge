-- Fix floor price calculation to include both external_marketplace_items AND marketplace_items (Lumio listings)
CREATE OR REPLACE FUNCTION calculate_external_collection_floor_price(p_collection_address TEXT)
RETURNS DECIMAL(20, 8)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_external_floor DECIMAL(20, 8);
  v_lumio_floor DECIMAL(20, 8);
  v_floor_price DECIMAL(20, 8);
BEGIN
  -- Get floor from external marketplace items (stored as decimal)
  SELECT MIN(price) INTO v_external_floor
  FROM external_marketplace_items
  WHERE collection_address = p_collection_address
    AND is_active = true
    AND listing_type = 'fixed'
    AND price > 0;
  
  -- Get floor from Lumio marketplace_items (stored as wei, need to convert)
  SELECT MIN(price / 1e18) INTO v_lumio_floor
  FROM marketplace_items
  WHERE LOWER(contract_address) = LOWER(p_collection_address)
    AND is_active = true
    AND listing_type = 'fixed'
    AND price > 0;
  
  -- Return minimum of both (handling nulls)
  IF v_external_floor IS NULL AND v_lumio_floor IS NULL THEN
    RETURN 0;
  ELSIF v_external_floor IS NULL THEN
    RETURN v_lumio_floor;
  ELSIF v_lumio_floor IS NULL THEN
    RETURN v_external_floor;
  ELSE
    RETURN LEAST(v_external_floor, v_lumio_floor);
  END IF;
END;
$$;