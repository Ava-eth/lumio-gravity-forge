-- Add mint schedule and featured flag to user_contracts for Magic Eden-style launchpad
-- This allows collection owners to set when minting starts/ends and feature their collections

-- Add new columns
ALTER TABLE public.user_contracts 
ADD COLUMN IF NOT EXISTS mint_start_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS mint_end_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false;

-- Add index for efficient queries on live minting collections
CREATE INDEX IF NOT EXISTS idx_user_contracts_mint_schedule 
ON public.user_contracts(is_public, mint_start_date, mint_end_date) 
WHERE is_public = true;

-- Add comments for documentation
COMMENT ON COLUMN public.user_contracts.mint_start_date IS 'When public minting starts (null = TBA, already started if in past)';
COMMENT ON COLUMN public.user_contracts.mint_end_date IS 'When public minting ends (null = infinity/no end)';
COMMENT ON COLUMN public.user_contracts.is_featured IS 'Featured collections appear with badge at top of live mint page';

-- Update the get_public_live_contracts function to include new fields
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
  is_verified_creator boolean,
  mint_start_date timestamp with time zone,
  mint_end_date timestamp with time zone,
  is_featured boolean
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
    u.is_verified_creator,
    uc.mint_start_date,
    uc.mint_end_date,
    uc.is_featured
  FROM user_contracts uc
  JOIN users u ON uc.user_id = u.id
  WHERE uc.is_public = true
    AND uc.base_uri IS NOT NULL
    AND uc.base_uri != ''
  ORDER BY 
    uc.is_featured DESC,  -- Featured collections first
    uc.deployed_at DESC;
END;
$function$;
