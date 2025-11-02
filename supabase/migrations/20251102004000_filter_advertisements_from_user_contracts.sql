-- Update get_user_contracts_with_stats to exclude advertisements
DROP FUNCTION IF EXISTS public.get_user_contracts_with_stats(text);

CREATE OR REPLACE FUNCTION public.get_user_contracts_with_stats(user_wallet text)
RETURNS TABLE (
  contract_id uuid,
  contract_address text,
  contract_name text,
  contract_symbol text,
  max_supply bigint,
  mint_price numeric,
  total_minted bigint,
  total_nfts_created bigint,
  deployed_at timestamp with time zone,
  is_verified boolean,
  is_public boolean,
  base_uri text,
  display_image text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    uc.id as contract_id,
    uc.contract_address,
    uc.contract_name,
    uc.contract_symbol,
    uc.max_supply,
    uc.mint_price,
    uc.total_minted,
    COALESCE(COUNT(DISTINCT nm.id), 0)::bigint as total_nfts_created,
    uc.deployed_at,
    uc.is_verified,
    uc.is_public,
    uc.base_uri,
    uc.display_image
  FROM user_contracts uc
  LEFT JOIN nft_metadata nm ON LOWER(nm.collection_address) = LOWER(uc.contract_address)
  INNER JOIN users u ON uc.user_id = u.id
  WHERE LOWER(u.wallet_address) = LOWER(user_wallet)
    AND (uc.spotlight_type IS NULL OR uc.spotlight_type != 'advertisement')
  GROUP BY 
    uc.id,
    uc.contract_address,
    uc.contract_name,
    uc.contract_symbol,
    uc.max_supply,
    uc.mint_price,
    uc.total_minted,
    uc.deployed_at,
    uc.is_verified,
    uc.is_public,
    uc.base_uri,
    uc.display_image
  ORDER BY uc.deployed_at DESC;
END;
$$;
