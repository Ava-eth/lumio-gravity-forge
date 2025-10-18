-- Update get_user_contracts_with_stats to include base_uri
DROP FUNCTION IF EXISTS public.get_user_contracts_with_stats(text);

CREATE OR REPLACE FUNCTION public.get_user_contracts_with_stats(user_wallet TEXT)
RETURNS TABLE(
  contract_id UUID,
  contract_address TEXT,
  contract_name TEXT,
  contract_symbol TEXT,
  max_supply BIGINT,
  mint_price NUMERIC,
  total_minted BIGINT,
  total_nfts_created BIGINT,
  deployed_at TIMESTAMP WITH TIME ZONE,
  is_verified BOOLEAN,
  base_uri TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    uc.id as contract_id,
    uc.contract_address as contract_address,
    uc.contract_name,
    uc.contract_symbol,
    uc.max_supply,
    uc.mint_price,
    uc.total_minted,
    COALESCE(nft_counts.nft_count, 0) as total_nfts_created,
    uc.deployed_at,
    uc.is_verified,
    uc.base_uri
  FROM user_contracts uc
  JOIN users u ON uc.user_id = u.id
  LEFT JOIN (
    SELECT 
      n.contract_address,
      COUNT(*) as nft_count
    FROM nfts n
    WHERE n.contract_address IS NOT NULL
    GROUP BY n.contract_address
  ) nft_counts ON uc.contract_address = nft_counts.contract_address
  WHERE u.wallet_address = user_wallet
  ORDER BY uc.deployed_at DESC;
END;
$$;