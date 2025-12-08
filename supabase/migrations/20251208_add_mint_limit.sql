-- Add mint limit per wallet to user_contracts
ALTER TABLE user_contracts 
ADD COLUMN IF NOT EXISTS mint_limit_per_wallet INTEGER DEFAULT 0;

-- 0 = unlimited mints, any positive number = max mints per wallet

COMMENT ON COLUMN user_contracts.mint_limit_per_wallet IS 'Maximum NFTs a single wallet can mint. 0 = unlimited.';

-- Create table to track mints per wallet per collection
CREATE TABLE IF NOT EXISTS collection_wallet_mints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL,
  wallet_address TEXT NOT NULL,
  mint_count INTEGER DEFAULT 0,
  last_mint_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(collection_address, wallet_address)
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_collection_wallet_mints_lookup 
ON collection_wallet_mints(collection_address, wallet_address);

-- Enable RLS
ALTER TABLE collection_wallet_mints ENABLE ROW LEVEL SECURITY;

-- Allow anyone to read mint counts (needed for frontend checks)
CREATE POLICY "Anyone can read mint counts"
ON collection_wallet_mints FOR SELECT
USING (true);

-- Allow authenticated users to insert/update their own mint records
CREATE POLICY "Users can track their mints"
ON collection_wallet_mints FOR INSERT
WITH CHECK (true);

CREATE POLICY "Users can update their mints"
ON collection_wallet_mints FOR UPDATE
USING (true);

-- Function to increment mint count (upsert pattern)
CREATE OR REPLACE FUNCTION increment_wallet_mint_count(
  p_collection_address TEXT,
  p_wallet_address TEXT,
  p_amount INTEGER DEFAULT 1
) RETURNS INTEGER AS $$
DECLARE
  v_new_count INTEGER;
BEGIN
  INSERT INTO collection_wallet_mints (collection_address, wallet_address, mint_count)
  VALUES (LOWER(p_collection_address), LOWER(p_wallet_address), p_amount)
  ON CONFLICT (collection_address, wallet_address)
  DO UPDATE SET 
    mint_count = collection_wallet_mints.mint_count + p_amount,
    last_mint_at = NOW(),
    updated_at = NOW()
  RETURNING mint_count INTO v_new_count;
  
  RETURN v_new_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if wallet can mint
CREATE OR REPLACE FUNCTION can_wallet_mint(
  p_collection_address TEXT,
  p_wallet_address TEXT,
  p_amount INTEGER DEFAULT 1
) RETURNS JSONB AS $$
DECLARE
  v_limit INTEGER;
  v_current_count INTEGER;
  v_can_mint BOOLEAN;
  v_remaining INTEGER;
BEGIN
  -- Get the mint limit for this collection
  SELECT mint_limit_per_wallet INTO v_limit
  FROM user_contracts
  WHERE contract_address = LOWER(p_collection_address);
  
  -- If no limit set (0 or NULL), allow unlimited
  IF v_limit IS NULL OR v_limit = 0 THEN
    RETURN jsonb_build_object(
      'can_mint', true,
      'limit', 0,
      'minted', COALESCE((
        SELECT mint_count FROM collection_wallet_mints 
        WHERE collection_address = LOWER(p_collection_address) 
        AND wallet_address = LOWER(p_wallet_address)
      ), 0),
      'remaining', -1,
      'message', 'No limit set'
    );
  END IF;
  
  -- Get current mint count for this wallet
  SELECT COALESCE(mint_count, 0) INTO v_current_count
  FROM collection_wallet_mints
  WHERE collection_address = LOWER(p_collection_address)
  AND wallet_address = LOWER(p_wallet_address);
  
  IF v_current_count IS NULL THEN
    v_current_count := 0;
  END IF;
  
  v_remaining := v_limit - v_current_count;
  v_can_mint := (v_current_count + p_amount) <= v_limit;
  
  RETURN jsonb_build_object(
    'can_mint', v_can_mint,
    'limit', v_limit,
    'minted', v_current_count,
    'remaining', v_remaining,
    'message', CASE 
      WHEN v_can_mint THEN 'OK'
      ELSE 'Mint limit reached for this wallet'
    END
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
