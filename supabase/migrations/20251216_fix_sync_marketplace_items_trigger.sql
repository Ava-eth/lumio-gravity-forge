-- Migration: Fix sync_marketplace_items trigger to properly set seller_wallet_address and marketplace_contract
-- Date: 2024-12-16
--
-- PROBLEM:
-- The trigger uses OLD.owner_address to get the seller, but:
-- 1. If the NFT was previously listed, OLD.owner_address is the MARKETPLACE CONTRACT, not the user
-- 2. The trigger doesn't set marketplace_contract column at all
--
-- SOLUTION:
-- 1. Use NEW.seller_address (set by frontend before trigger fires) instead of OLD.owner_address
-- 2. Pass through NEW.marketplace_contract to marketplace_items

CREATE OR REPLACE FUNCTION sync_marketplace_items()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_nft_id uuid;
  v_seller_wallet text;
  v_seller_id uuid;
  v_listing_type text;
  v_marketplace_contract text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- NFT is being LISTED (is_listed changes to true)
    IF NEW.is_listed = true AND (OLD.is_listed = false OR OLD.is_listed IS NULL) THEN
      
      -- FIXED: Use NEW.seller_address which is set by the frontend BEFORE this trigger
      -- This contains the actual user's wallet address, not the marketplace contract
      v_seller_wallet := COALESCE(NEW.seller_address, OLD.owner_address);
      
      -- Get marketplace contract from the update (set by frontend)
      v_marketplace_contract := NEW.marketplace_contract;
      
      -- Get seller's user ID from users table
      SELECT id INTO v_seller_id
      FROM users
      WHERE LOWER(wallet_address) = LOWER(v_seller_wallet);
      
      -- Try to get nft_id from nfts table (if it exists)
      SELECT id INTO v_nft_id
      FROM nfts
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      AND token_id = NEW.token_id
      LIMIT 1;
      
      -- Determine listing type (check if it's an auction)
      v_listing_type := 'fixed_price'; -- Default
      
      -- Insert or update marketplace_items with CORRECT seller and marketplace_contract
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
        created_at,
        updated_at
      ) VALUES (
        v_nft_id,
        v_seller_id,
        v_seller_wallet,  -- FIXED: Now uses NEW.seller_address, NOT OLD.owner_address
        v_marketplace_contract,  -- NEW: Now includes marketplace_contract
        COALESCE(NEW.price, 0),
        'G',
        v_listing_type,
        true,
        NEW.token_id,
        NEW.collection_address,
        NOW(),
        NOW()
      )
      ON CONFLICT (token_id, contract_address) 
      DO UPDATE SET
        seller_id = EXCLUDED.seller_id,
        seller_wallet_address = EXCLUDED.seller_wallet_address,
        marketplace_contract = EXCLUDED.marketplace_contract,
        price = EXCLUDED.price,
        is_active = true,
        updated_at = NOW();
      
    -- NFT is being DELISTED (is_listed changes to false)
    ELSIF NEW.is_listed = false AND OLD.is_listed = true THEN
      
      -- Mark marketplace item as inactive
      UPDATE marketplace_items
      SET 
        is_active = false,
        updated_at = NOW()
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      AND token_id = NEW.token_id
      AND is_active = true;
      
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Recreate the trigger to use the updated function
DROP TRIGGER IF EXISTS trigger_sync_marketplace_items ON nft_metadata;
CREATE TRIGGER trigger_sync_marketplace_items
  AFTER UPDATE OF is_listed, price
  ON nft_metadata
  FOR EACH ROW
  EXECUTE FUNCTION sync_marketplace_items();

COMMENT ON FUNCTION sync_marketplace_items() IS
'Automatically syncs nft_metadata listings to marketplace_items table.
FIXED 2024-12-16: Uses NEW.seller_address instead of OLD.owner_address to get correct seller.
Also includes marketplace_contract field for V1/V2 tracking.';
