-- Add display_priority system for live collections ranking
-- Higher priority = appears first on live page
-- Lumio official collections will have priority 1000+
-- Community collections default to priority 0

-- Add priority column
ALTER TABLE public.user_contracts 
ADD COLUMN IF NOT EXISTS display_priority INTEGER DEFAULT 0;

-- Add index for efficient sorting
CREATE INDEX IF NOT EXISTS idx_user_contracts_display_priority 
ON public.user_contracts(display_priority DESC, deployed_at DESC) 
WHERE is_public = true;

-- Add comment for documentation
COMMENT ON COLUMN public.user_contracts.display_priority IS 'Display ranking on live page (higher = appears first). Lumio official: 1000+, Community: 0-999';

-- Set Lumio official wallet collections to highest priority (if you know the wallet address)
-- UPDATE public.user_contracts 
-- SET display_priority = 1000 
-- WHERE user_id IN (SELECT id FROM users WHERE wallet_address = '0xLUMIO_OFFICIAL_WALLET');

-- Update the get_public_live_contracts function to include priority and sort by it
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
  is_featured boolean,
  display_priority integer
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
    uc.is_featured,
    uc.display_priority
  FROM user_contracts uc
  JOIN users u ON uc.user_id = u.id
  WHERE uc.is_public = true
    AND uc.base_uri IS NOT NULL
    AND uc.base_uri != ''
  ORDER BY 
    uc.display_priority DESC,  -- Highest priority first (Lumio collections at top)
    uc.is_featured DESC,       -- Featured collections next
    uc.deployed_at DESC;       -- Then by newest
END;
$function$;
