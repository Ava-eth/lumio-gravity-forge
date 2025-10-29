-- Create collection verification requests table
CREATE TABLE IF NOT EXISTS collection_verification_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_address TEXT NOT NULL,
  contract_name TEXT NOT NULL,
  contract_symbol TEXT,
  owner_wallet TEXT NOT NULL,
  mint_price NUMERIC NOT NULL DEFAULT 0,
  total_supply BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  reviewed_by_wallet TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE collection_verification_requests ENABLE ROW LEVEL SECURITY;

-- Users can view their own requests
CREATE POLICY "Users can view their own verification requests"
ON collection_verification_requests
FOR SELECT
USING (owner_wallet IS NOT NULL);

-- Users can create verification requests
CREATE POLICY "Users can create verification requests"
ON collection_verification_requests
FOR INSERT
WITH CHECK (owner_wallet IS NOT NULL);

-- Admins can view all requests
CREATE POLICY "Admins can view all verification requests"
ON collection_verification_requests
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM admin_wallets
    WHERE wallet_address = current_setting('request.jwt.claim.wallet_address', true)
    AND ((privileges ->> 'platform_admin')::boolean = true)
  )
);

-- Admins can update requests
CREATE POLICY "Admins can update verification requests"
ON collection_verification_requests
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM admin_wallets
    WHERE wallet_address = current_setting('request.jwt.claim.wallet_address', true)
    AND ((privileges ->> 'platform_admin')::boolean = true)
  )
);

-- Create index for faster queries
CREATE INDEX idx_verification_requests_status ON collection_verification_requests(status);
CREATE INDEX idx_verification_requests_owner ON collection_verification_requests(owner_wallet);

-- Trigger to update updated_at
CREATE TRIGGER update_verification_requests_updated_at
  BEFORE UPDATE ON collection_verification_requests
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();