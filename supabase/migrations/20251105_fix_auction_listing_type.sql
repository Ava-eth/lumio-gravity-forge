-- ============================================================================
-- FIX AUCTION LISTING TYPE IN MARKETPLACE_ITEMS
-- ============================================================================
-- Problem: marketplace_items always gets listing_type='fixed_price' even for auctions
-- Solution: Detect auction listings and set correct listing_type
-- ============================================================================

-- Update the sync function to properly detect auction listings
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
  v_has_auction boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- NFT is being LISTED (is_listed changes to true)
    IF NEW.is_listed = true AND (OLD.is_listed = false OR OLD.is_listed IS NULL) THEN
      
      -- Store the ORIGINAL owner's wallet (before transfer to marketplace contract)
      v_seller_wallet := OLD.owner_address;
      
      -- Update nft_metadata to track the original seller
      UPDATE nft_metadata
      SET seller_address = v_seller_wallet
      WHERE collection_address = NEW.collection_address
      AND token_id = NEW.token_id;
      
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
      
      -- Determine listing type by checking if there's a recent auction_start activity
      -- within the last 10 seconds (to catch auction listings)
      SELECT EXISTS (
        SELECT 1 FROM activities
        WHERE activity_type = 'auction_start'
        AND LOWER(collection_address) = LOWER(NEW.collection_address)
        AND token_id = NEW.token_id
        AND created_at > NOW() - INTERVAL '10 seconds'
      ) INTO v_has_auction;
      
      v_listing_type := CASE 
        WHEN v_has_auction THEN 'auction'
        ELSE 'fixed_price'
      END;
      
      RAISE NOTICE 'Listing NFT % on collection % as %', 
        NEW.token_id, NEW.collection_address, v_listing_type;
      
      -- Insert or update marketplace_items
      INSERT INTO marketplace_items (
        nft_id,
        seller_id,
        seller_wallet_address,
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
        NEW.owner_address, -- Marketplace contract address (escrow)
        COALESCE(NEW.price, 0),
        'G',
        v_listing_type, -- Now properly detected!
        true,
        NEW.token_id,
        NEW.collection_address,
        NOW(),
        NOW()
      )
      ON CONFLICT (token_id, contract_address) 
      WHERE is_active = true
      DO UPDATE SET
        seller_id = EXCLUDED.seller_id,
        seller_wallet_address = EXCLUDED.seller_wallet_address,
        price = EXCLUDED.price,
        listing_type = EXCLUDED.listing_type, -- Update listing type too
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

COMMENT ON FUNCTION sync_marketplace_items() IS
'Syncs nft_metadata listings to marketplace_items with proper auction/fixed_price detection';

-- Backfill existing marketplace items with correct listing_type
-- by checking if they have auction details (start_price, end_time, etc)
UPDATE marketplace_items
SET 
  listing_type = 'auction',
  updated_at = NOW()
WHERE is_active = true
AND (
  auction_start_time IS NOT NULL 
  OR auction_end_time IS NOT NULL
  OR start_price IS NOT NULL
)
AND listing_type = 'fixed_price';

-- Log the fix
DO $$
DECLARE
  v_updated_count integer;
BEGIN
  GET DIAGNOSTICS v_updated_count = ROW_COUNT;
  RAISE NOTICE 'Fixed % marketplace items to have correct listing_type=auction', v_updated_count;
END $$;

-- Create index on listing_type and is_active for better query performance
CREATE INDEX IF NOT EXISTS idx_marketplace_items_listing_type_active 
ON marketplace_items(listing_type, is_active) WHERE is_active = true;

COMMENT ON INDEX idx_marketplace_items_listing_type_active IS
'Optimizes queries filtering by listing type and active status';
