-- ============================================================================
-- Prevent Contract Addresses in Activity seller_address
-- ============================================================================
-- Problem: Activities are still being inserted with marketplace contract
-- addresses in the seller_address field, causing the contract to get credit
-- for sales in the users.nfts_sold statistics.
--
-- Solution: Add a database constraint to REJECT any activities where
-- seller_address is a known marketplace contract address.
-- ============================================================================

-- Create a function to validate seller_address before insert/update
CREATE OR REPLACE FUNCTION validate_activity_seller_address()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  marketplace_addresses TEXT[] := ARRAY[
    '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',  -- Current Lumio Marketplace
    '0x8aa4264b11ddceb272de50ce5792d3b299845184'   -- TheOpenMarket (old)
  ];
BEGIN
  -- Check if seller_address is a marketplace contract
  IF NEW.activity_type IN ('sale', 'purchase', 'auction_completed') THEN
    IF NEW.seller_address IS NOT NULL AND 
       LOWER(NEW.seller_address) = ANY(marketplace_addresses) THEN
      RAISE EXCEPTION 'Cannot use marketplace contract address (%) as seller_address. Activity type: %, Collection: %, Token: %',
        NEW.seller_address, NEW.activity_type, NEW.collection_address, NEW.token_id
        USING HINT = 'Get seller from marketplace_items table instead';
    END IF;
    
    -- Also block zero address
    IF NEW.seller_address IS NOT NULL AND 
       NEW.seller_address LIKE '0x00000000%' THEN
      RAISE WARNING 'Zero address detected as seller_address for % activity. Collection: %, Token: %. Setting to NULL.',
        NEW.activity_type, NEW.collection_address, NEW.token_id;
      NEW.seller_address := NULL;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS validate_seller_address_trigger ON activities;

-- Create trigger to validate on INSERT and UPDATE
CREATE TRIGGER validate_seller_address_trigger
  BEFORE INSERT OR UPDATE ON activities
  FOR EACH ROW
  EXECUTE FUNCTION validate_activity_seller_address();

-- Add comment
COMMENT ON FUNCTION validate_activity_seller_address() IS 
  'Prevents marketplace contract addresses from being inserted as seller_address in activities table. This ensures accurate user statistics for nfts_sold.';

-- Log the change
DO $$
BEGIN
  RAISE NOTICE 'Validation trigger created: Activities with marketplace contract as seller_address will be REJECTED';
  RAISE NOTICE 'Blocked addresses: 0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473 (Lumio), 0x8Aa4264b11dDceb272DE50CE5792D3B299845184 (OpenMarket)';
END $$;
