
-- Drop the broken trigger first
DROP TRIGGER IF EXISTS reset_nft_commission_trigger ON nft_metadata;

-- Replace the broken function with a working one
CREATE OR REPLACE FUNCTION public.reset_nft_commission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Reset commission when owner changes - only update fields that exist
  IF OLD.owner_address IS DISTINCT FROM NEW.owner_address THEN
    -- Delete likes and views for this NFT using collection_address and token_id
    DELETE FROM nft_likes 
    WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
    AND token_id = NEW.token_id;
    
    DELETE FROM nft_views
    WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
    AND token_id = NEW.token_id;
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Re-create the trigger on nft_metadata (only if ownership reset is needed)
CREATE TRIGGER reset_nft_commission_trigger
  AFTER UPDATE ON nft_metadata
  FOR EACH ROW
  EXECUTE FUNCTION public.reset_nft_commission();

-- Now fix all existing NFTs with mismatched ownership from sales
UPDATE nft_metadata nm
SET 
  owner_address = LOWER(latest_sale.buyer_address),
  is_listed = false,
  price = 0,
  seller_address = NULL,
  last_synced_at = NOW()
FROM (
  SELECT DISTINCT ON (collection_address, token_id) 
    collection_address, 
    token_id, 
    buyer_address,
    created_at
  FROM activities
  WHERE activity_type IN ('sale', 'purchase')
    AND buyer_address IS NOT NULL
  ORDER BY collection_address, token_id, created_at DESC
) latest_sale
WHERE LOWER(nm.collection_address) = LOWER(latest_sale.collection_address)
  AND nm.token_id = latest_sale.token_id
  AND LOWER(nm.owner_address) != LOWER(latest_sale.buyer_address);

-- Create trigger function to auto-update NFT ownership on sale activities
CREATE OR REPLACE FUNCTION public.update_nft_ownership_on_sale()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only process sale/purchase activities with buyer info
  IF NEW.activity_type IN ('sale', 'purchase') AND NEW.buyer_address IS NOT NULL AND NEW.collection_address IS NOT NULL AND NEW.token_id IS NOT NULL THEN
    UPDATE nft_metadata
    SET 
      owner_address = LOWER(NEW.buyer_address),
      is_listed = false,
      price = 0,
      seller_address = NULL,
      last_synced_at = NOW()
    WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
      AND token_id = NEW.token_id;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger on activities table
DROP TRIGGER IF EXISTS trigger_update_nft_ownership_on_sale ON activities;
CREATE TRIGGER trigger_update_nft_ownership_on_sale
  AFTER INSERT ON activities
  FOR EACH ROW
  EXECUTE FUNCTION public.update_nft_ownership_on_sale();
