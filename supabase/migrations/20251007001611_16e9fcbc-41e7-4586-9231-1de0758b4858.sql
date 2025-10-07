-- Create whitelist table for contract minting
CREATE TABLE public.contract_whitelist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_address TEXT NOT NULL,
  wallet_address TEXT NOT NULL,
  added_by_wallet TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(contract_address, wallet_address)
);

-- Add comment
COMMENT ON TABLE public.contract_whitelist IS 'Stores whitelisted wallet addresses for contract minting';

-- Enable RLS
ALTER TABLE public.contract_whitelist ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Whitelist is viewable by everyone"
ON public.contract_whitelist
FOR SELECT
USING (true);

CREATE POLICY "Contract owners can add to whitelist"
ON public.contract_whitelist
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_contracts uc
    JOIN users u ON uc.user_id = u.id
    WHERE uc.contract_address = contract_whitelist.contract_address
    AND u.wallet_address = added_by_wallet
  )
);

CREATE POLICY "Contract owners can delete from whitelist"
ON public.contract_whitelist
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM user_contracts uc
    JOIN users u ON uc.user_id = u.id
    WHERE uc.contract_address = contract_whitelist.contract_address
    AND u.wallet_address = current_setting('request.jwt.claim.wallet_address', true)
  )
);

-- Function to check if wallet is whitelisted
CREATE OR REPLACE FUNCTION public.is_wallet_whitelisted(contract_addr text, wallet_addr text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM contract_whitelist
    WHERE contract_address = contract_addr
    AND wallet_address = wallet_addr
  );
END;
$$;

-- Create index for performance
CREATE INDEX idx_contract_whitelist_contract ON contract_whitelist(contract_address);
CREATE INDEX idx_contract_whitelist_wallet ON contract_whitelist(wallet_address);