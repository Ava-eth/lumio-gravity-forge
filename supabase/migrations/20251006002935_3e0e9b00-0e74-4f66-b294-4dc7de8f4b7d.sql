-- Add is_public field to user_contracts table
ALTER TABLE user_contracts ADD COLUMN IF NOT EXISTS is_public boolean DEFAULT false;
ALTER TABLE user_contracts ADD COLUMN IF NOT EXISTS base_uri text;

-- Add comment
COMMENT ON COLUMN user_contracts.is_public IS 'Whether this contract is available for public live minting';
COMMENT ON COLUMN user_contracts.base_uri IS 'IPFS base URI for contract metadata';

-- Create function to check if contract has metadata
CREATE OR REPLACE FUNCTION public.contract_has_metadata(contract_addr text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_contracts
    WHERE contract_address = contract_addr
    AND base_uri IS NOT NULL
    AND base_uri != ''
  );
END;
$$;

-- Create function to get public live contracts
CREATE OR REPLACE FUNCTION public.get_public_live_contracts()
RETURNS TABLE (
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
  creator_wallet text,
  creator_name text,
  creator_avatar text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
    uc.deployed_at,
    uc.is_verified,
    uc.base_uri,
    u.wallet_address as creator_wallet,
    u.display_name as creator_name,
    u.avatar_url as creator_avatar
  FROM user_contracts uc
  JOIN users u ON uc.user_id = u.id
  WHERE uc.is_public = true
    AND uc.base_uri IS NOT NULL
    AND uc.base_uri != ''
  ORDER BY uc.deployed_at DESC;
END;
$$;