-- ============================================================================
-- FIX LISTING ACTIVITY USER ID
-- ============================================================================
-- Issue: log_marketplace_listing() was using NEW.owner_address (marketplace contract)
-- instead of OLD.owner_address (actual seller before listing)
-- This caused activities to not be recorded for the correct user
-- ============================================================================

DROP FUNCTION IF EXISTS log_marketplace_listing() CASCADE;

CREATE OR REPLACE FUNCTION log_marketplace_listing()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  user_id_val UUID;
  nft_data RECORD;
BEGIN
  -- Only log if NFT is being listed (not delisted)
  IF NOT (NEW.is_listed = true AND (OLD.is_listed = false OR OLD.is_listed IS NULL)) THEN
    RETURN NEW;
  END IF;

  -- Get user ID from the ORIGINAL owner (before listing to marketplace contract)
  -- OLD.owner_address = User's wallet before escrow transfer
  -- NEW.owner_address = Marketplace contract after escrow transfer
  SELECT id INTO user_id_val 
  FROM users 
  WHERE LOWER(wallet_address) = LOWER(OLD.owner_address); -- ✅ Use OLD, not NEW
  
  -- Get NFT metadata
  SELECT name, image_url INTO nft_data
  FROM nft_metadata
  WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
  AND token_id = NEW.token_id
  LIMIT 1;
  
  -- Log listing activity
  IF user_id_val IS NOT NULL THEN
    INSERT INTO activities (
      user_id,
      activity_type,
      price,
      currency,
      nft_name,
      nft_image_url,
      collection_address,
      token_id,
      seller_address,
      created_at
    ) VALUES (
      user_id_val,
      'list', -- Correct activity type
      NEW.price, -- Show price on listing
      'G',
      COALESCE(nft_data.name, 'NFT #' || NEW.token_id),
      nft_data.image_url,
      NEW.collection_address,
      NEW.token_id,
      OLD.owner_address, -- Original seller's wallet
      NOW()
    );
  END IF;
  
  RETURN NEW;
END;
$$;

-- Recreate listing trigger
DROP TRIGGER IF EXISTS trigger_log_marketplace_listing ON nft_metadata;
CREATE TRIGGER trigger_log_marketplace_listing
AFTER UPDATE OF is_listed ON nft_metadata
FOR EACH ROW
EXECUTE FUNCTION log_marketplace_listing();

COMMENT ON FUNCTION log_marketplace_listing() IS
'Logs list activity for the ORIGINAL owner (before escrow transfer). Uses OLD.owner_address to get actual seller, not marketplace contract.';

-- ============================================================================
-- VERIFICATION
-- ============================================================================
-- After running this migration:
-- 1. List an NFT
-- 2. Check Profile >> Activity tab
-- 3. Should show "list" badge with price displayed
-- 4. Activity should appear for the seller, not marketplace contract
