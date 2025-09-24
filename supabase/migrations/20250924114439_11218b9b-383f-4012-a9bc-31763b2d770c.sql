-- Add user_contracts table for tracking deployed contracts
CREATE TABLE public.user_contracts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contract_address TEXT NOT NULL UNIQUE,
  contract_name TEXT NOT NULL,
  contract_symbol TEXT NOT NULL,
  max_supply BIGINT NOT NULL,
  mint_price NUMERIC NOT NULL DEFAULT 0,
  royalty_fee INTEGER NOT NULL DEFAULT 500,
  deployment_tx_hash TEXT,
  deployed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_verified BOOLEAN DEFAULT false,
  total_minted BIGINT DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add indexes for performance
CREATE INDEX idx_user_contracts_user_id ON public.user_contracts(user_id);
CREATE INDEX idx_user_contracts_address ON public.user_contracts(contract_address);

-- Update nfts table to include real blockchain data
ALTER TABLE public.nfts ADD COLUMN IF NOT EXISTS token_id BIGINT;
ALTER TABLE public.nfts ADD COLUMN IF NOT EXISTS contract_address TEXT;
ALTER TABLE public.nfts ADD COLUMN IF NOT EXISTS mint_tx_hash TEXT;
ALTER TABLE public.nfts ADD COLUMN IF NOT EXISTS metadata_uri TEXT;
ALTER TABLE public.nfts ADD COLUMN IF NOT EXISTS is_minted BOOLEAN DEFAULT false;

-- Add indexes for NFT lookups
CREATE INDEX IF NOT EXISTS idx_nfts_contract_token ON public.nfts(contract_address, token_id);
CREATE INDEX IF NOT EXISTS idx_nfts_mint_tx ON public.nfts(mint_tx_hash);

-- Enable RLS on user_contracts
ALTER TABLE public.user_contracts ENABLE ROW LEVEL SECURITY;

-- Create policies for user_contracts
CREATE POLICY "User contracts are viewable by everyone" 
ON public.user_contracts 
FOR SELECT 
USING (true);

CREATE POLICY "Users can create their own contracts" 
ON public.user_contracts 
FOR INSERT 
WITH CHECK (user_id IN (SELECT id FROM users WHERE wallet_address IS NOT NULL));

CREATE POLICY "Users can update their own contracts" 
ON public.user_contracts 
FOR UPDATE 
USING (user_id IN (SELECT id FROM users WHERE wallet_address IS NOT NULL));

-- Create trigger for user_contracts updated_at
CREATE TRIGGER update_user_contracts_updated_at
BEFORE UPDATE ON public.user_contracts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to get user's deployed contracts with stats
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
  is_verified BOOLEAN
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
    COALESCE(nft_counts.nft_count, 0) as total_nfts_created,
    uc.deployed_at,
    uc.is_verified
  FROM user_contracts uc
  JOIN users u ON uc.user_id = u.id
  LEFT JOIN (
    SELECT 
      contract_address,
      COUNT(*) as nft_count
    FROM nfts 
    WHERE contract_address IS NOT NULL
    GROUP BY contract_address
  ) nft_counts ON uc.contract_address = nft_counts.contract_address
  WHERE u.wallet_address = user_wallet
  ORDER BY uc.deployed_at DESC;
END;
$$;