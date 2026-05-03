
ALTER TABLE public.user_contracts ADD COLUMN IF NOT EXISTS chain_id integer NOT NULL DEFAULT 1625;
CREATE INDEX IF NOT EXISTS idx_user_contracts_chain_id ON public.user_contracts(chain_id);

DROP FUNCTION IF EXISTS public.get_user_contracts_with_stats(text);

CREATE OR REPLACE FUNCTION public.get_user_contracts_with_stats(user_wallet text)
 RETURNS TABLE(id uuid, user_id uuid, contract_address text, contract_name text, contract_symbol text, max_supply bigint, mint_price numeric, royalty_fee integer, deployment_tx_hash text, deployed_at timestamp with time zone, is_verified boolean, total_minted bigint, display_image text, banner_image text, is_public boolean, base_uri text, mint_start_date timestamp with time zone, mint_end_date timestamp with time zone, is_featured boolean, category text, lp_minting_enabled boolean, lp_cost integer, created_at timestamp with time zone, updated_at timestamp with time zone, total_volume numeric, floor_price numeric, listed_count bigint, factory_version text, chain_id integer)
 LANGUAGE sql
 STABLE
AS $function$
  SELECT 
    uc.id, uc.user_id, uc.contract_address, uc.contract_name, uc.contract_symbol,
    uc.max_supply, uc.mint_price, uc.royalty_fee, uc.deployment_tx_hash, uc.deployed_at,
    uc.is_verified, uc.total_minted, uc.display_image, uc.banner_image, uc.is_public,
    uc.base_uri, uc.mint_start_date, uc.mint_end_date, uc.is_featured, uc.category,
    uc.lp_minting_enabled, uc.lp_cost, uc.created_at, uc.updated_at,
    COALESCE(stats.total_volume, 0) as total_volume,
    COALESCE(stats.floor_price, 0) as floor_price,
    COALESCE(stats.listed_count, 0) as listed_count,
    COALESCE(uc.factory_version, 'V2') as factory_version,
    COALESCE(uc.chain_id, 1625) as chain_id
  FROM user_contracts uc
  LEFT JOIN LATERAL (
    SELECT 
      SUM(CASE WHEN a.activity_type = 'sale' THEN a.price ELSE 0 END) as total_volume,
      MIN(CASE WHEN nm.is_listed AND nm.price > 0 THEN nm.price END) as floor_price,
      COUNT(CASE WHEN nm.is_listed THEN 1 END) as listed_count
    FROM nft_metadata nm
    LEFT JOIN activities a ON a.collection_address = nm.collection_address
    WHERE nm.collection_address = uc.contract_address
  ) stats ON true
  WHERE uc.user_id IN (
    SELECT id FROM users WHERE LOWER(wallet_address) = LOWER(user_wallet)
  )
  ORDER BY uc.deployed_at DESC;
$function$;

-- Backfill chain_id from nft_metadata where possible
UPDATE public.user_contracts uc
SET chain_id = nm.chain_id
FROM (
  SELECT DISTINCT ON (collection_address) collection_address, chain_id
  FROM public.nft_metadata
  WHERE chain_id IS NOT NULL
) nm
WHERE LOWER(uc.contract_address) = LOWER(nm.collection_address)
  AND uc.chain_id IS DISTINCT FROM nm.chain_id;
