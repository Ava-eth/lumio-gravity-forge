-- Create public_contracts table for dynamically discovered NFT collections
CREATE TABLE IF NOT EXISTS public.public_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_address TEXT NOT NULL UNIQUE,
  contract_name TEXT,
  contract_symbol TEXT,
  contract_type TEXT NOT NULL CHECK (contract_type IN ('ERC721', 'ERC1155')),
  total_supply BIGINT DEFAULT 0,
  owner_count INTEGER DEFAULT 0,
  is_verified BOOLEAN DEFAULT false,
  metadata JSONB DEFAULT '{}'::jsonb,
  first_seen_block BIGINT,
  last_synced_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create index for faster lookups
CREATE INDEX idx_public_contracts_address ON public.public_contracts(contract_address);
CREATE INDEX idx_public_contracts_type ON public.public_contracts(contract_type);
CREATE INDEX idx_public_contracts_verified ON public.public_contracts(is_verified);

-- Enable RLS
ALTER TABLE public.public_contracts ENABLE ROW LEVEL SECURITY;

-- Everyone can read public contracts
CREATE POLICY "Public contracts are viewable by everyone"
  ON public.public_contracts
  FOR SELECT
  USING (true);

-- System can insert/update discovered contracts
CREATE POLICY "System can manage public contracts"
  ON public.public_contracts
  FOR ALL
  USING (true);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_public_contracts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
CREATE TRIGGER update_public_contracts_updated_at
  BEFORE UPDATE ON public.public_contracts
  FOR EACH ROW
  EXECUTE FUNCTION update_public_contracts_updated_at();