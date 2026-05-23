-- ============================================================================
-- EMERGENCY FIX: Infinite Loop in sync_marketplace_items Trigger
-- ============================================================================
-- Problem: Trigger fires on UPDATE of nft_metadata.is_listed
--          But the trigger function ALSO updates nft_metadata
--          This causes infinite recursion and hangs the database
-- ============================================================================

-- STEP 1: IMMEDIATELY DROP THE PROBLEMATIC TRIGGER
DROP TRIGGER IF EXISTS trigger_sync_marketplace_items ON nft_metadata;

-- STEP 2: Fix the function to NOT update nft_metadata (remove circular dependency)
CREATE OR REPLACE FUNCTION public.sync_marketplace_items()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_seller_wallet text;
  v_seller_id uuid;
  v_marketplace_contract text;
  v_chain_id integer;
  v_currency text;
BEGIN
  -- Only process UPDATE operations
  IF TG_OP = 'UPDATE' THEN
    
    -- LISTING: is_listed changed from false to true
    IF NEW.is_listed = true AND (OLD.is_listed = false OR OLD.is_listed IS NULL) THEN
      
      v_seller_wallet := COALESCE(NEW.seller_address, NEW.owner_address);
      v_marketplace_contract := NEW.marketplace_contract;
      
      -- Get chain_id from user_contracts
      SELECT chain_id INTO v_chain_id
      FROM user_contracts
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      LIMIT 1;
      
      v_chain_id := COALESCE(v_chain_id, 1625);
      v_currency := CASE 
        WHEN v_chain_id = 143 THEN 'MON' 
        WHEN v_chain_id = 8453 THEN 'ETH' 
        ELSE 'G' 
      END;
      
      -- Get seller user ID
      SELECT id INTO v_seller_id
      FROM users
      WHERE LOWER(wallet_address) = LOWER(v_seller_wallet);
      
      -- Insert or update marketplace_items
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
        chain_id,
        created_at,
        updated_at
      ) VALUES (
        NULL,
        v_seller_id,
        v_seller_wallet,
        v_marketplace_contract,
        COALESCE(NEW.price, 0),
        v_currency,
        'fixed_price',
        true,
        NEW.token_id,
        NEW.collection_address,
        v_chain_id,
        NOW(),
        NOW()
      )
      ON CONFLICT (contract_address, token_id)
      DO UPDATE SET
        seller_id = EXCLUDED.seller_id,
        seller_wallet_address = EXCLUDED.seller_wallet_address,
        marketplace_contract = EXCLUDED.marketplace_contract,
        price = EXCLUDED.price,
        currency = EXCLUDED.currency,
        chain_id = EXCLUDED.chain_id,
        is_active = true,
        updated_at = NOW();
      
    -- DELISTING: is_listed changed from true to false
    ELSIF NEW.is_listed = false AND OLD.is_listed = true THEN
      
      -- Mark as inactive in marketplace_items
      UPDATE marketplace_items
      SET 
        is_active = false,
        updated_at = NOW()
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
        AND token_id = NEW.token_id
        AND is_active = true;
      
    END IF;
    
  END IF;
  
  -- ⚠️ CRITICAL: DO NOT UPDATE nft_metadata HERE
  -- This would cause infinite recursion!
  
  RETURN NEW;
END;
$function$;

-- STEP 3: Recreate trigger (safe now - no circular updates)
CREATE TRIGGER trigger_sync_marketplace_items
  AFTER UPDATE OF is_listed, price, seller_address, marketplace_contract
  ON nft_metadata
  FOR EACH ROW
  EXECUTE FUNCTION sync_marketplace_items();

-- ============================================================================
-- VERIFICATION
-- ============================================================================

-- Check trigger exists and is attached correctly
SELECT 
  tgname as trigger_name,
  tgrelid::regclass as table_name,
  tgtype,
  tgenabled
FROM pg_trigger
WHERE tgname = 'trigger_sync_marketplace_items';

-- Test: This should NOT hang anymore
-- UPDATE nft_metadata 
-- SET is_listed = true, price = 1
-- WHERE collection_address = '0xcb9e5df85efeedb04c087686492a9fa54db6c071'
--   AND token_id = 0;

-- ============================================================================
-- SUMMARY
-- ============================================================================
-- ✅ Removed circular dependency (trigger no longer updates nft_metadata)
-- ✅ Trigger only updates marketplace_items (one-way sync)
-- ✅ No more infinite loops
-- ✅ Profile page should load normally now
-- ============================================================================
