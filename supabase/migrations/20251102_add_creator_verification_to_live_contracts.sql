-- Drop and recreate get_public_live_contracts function with is_verified_creator
DROP FUNCTION IF EXISTS public.get_public_live_contracts();

CREATE FUNCTION public.get_public_live_contracts()
RETURNS TABLE(
  contract_id uuid, 
  contract_address text, 
  contract_name text, 
  contract_symbol text, 
  max_supply bigint, 
  mint_price numeric, 
  total_minted bigint, 
  deployed_at timestamp with time zone, 
  is_verified boolean, 
  base_uri text, 
  display_image text,
  creator_wallet text, 
  creator_name text, 
  creator_avatar text,
  is_verified_creator boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
    uc.deployed_at,
    uc.is_verified,
    uc.base_uri,
    uc.display_image,
    u.wallet_address as creator_wallet,
    u.display_name as creator_name,
    u.avatar_url as creator_avatar,
    u.is_verified_creator
  FROM user_contracts uc
  JOIN users u ON uc.user_id = u.id
  WHERE uc.is_public = true
    AND uc.base_uri IS NOT NULL
    AND uc.base_uri != ''
  ORDER BY uc.deployed_at DESC;
END;
$function$;
