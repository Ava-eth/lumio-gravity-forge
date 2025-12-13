-- Update get_user_contracts_with_stats to include mint schedule fields
DROP FUNCTION IF EXISTS public.get_user_contracts_with_stats(text);

CREATE OR REPLACE FUNCTION public.get_user_contracts_with_stats(user_wallet text) 
RETURNS TABLE(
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
  display_image text,
  mint_start_date timestamp with time zone,
  mint_end_date timestamp with time zone,
  is_featured boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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
    uc.display_image,
    uc.mint_start_date,
    uc.mint_end_date,
    uc.is_featured
  FROM user_contracts uc
  LEFT JOIN nft_metadata nm ON LOWER(nm.collection_address) = LOWER(uc.contract_address)
  INNER JOIN users u ON uc.user_id = u.id
  WHERE LOWER(u.wallet_address) = LOWER(user_wallet)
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
    uc.display_image,
    uc.mint_start_date,
    uc.mint_end_date,
    uc.is_featured
  ORDER BY uc.deployed_at DESC;
END;
$$;
