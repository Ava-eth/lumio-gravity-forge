-- Fix increment_user_collections to lowercase wallet address before matching
-- This fixes a bug where mixed-case addresses wouldn't match lowercase stored addresses

CREATE OR REPLACE FUNCTION public.increment_user_collections(user_wallet TEXT)
RETURNS void AS $$
BEGIN
  UPDATE users 
  SET collections_deployed = collections_deployed + 1
  WHERE wallet_address = LOWER(user_wallet);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Also fix increment_user_nft_transactions to lowercase
CREATE OR REPLACE FUNCTION public.increment_user_nft_transactions(user_wallet TEXT, transaction_type TEXT)
RETURNS void AS $$
BEGIN
  IF transaction_type = 'sold' THEN
    UPDATE users 
    SET nfts_sold = nfts_sold + 1
    WHERE wallet_address = LOWER(user_wallet);
  ELSIF transaction_type = 'bought' THEN
    UPDATE users 
    SET nfts_bought = nfts_bought + 1
    WHERE wallet_address = LOWER(user_wallet);
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Recalculate collections_deployed for all users based on actual user_contracts table
-- This fixes all existing users who were affected by the case-sensitivity bug
UPDATE users u
SET collections_deployed = (
  SELECT COUNT(*) 
  FROM user_contracts uc 
  WHERE uc.user_id = u.id
);

-- Add comment explaining the fix
COMMENT ON FUNCTION public.increment_user_collections(TEXT) IS 'Increments collections_deployed count for a user. Auto-lowercases wallet address for matching.';
