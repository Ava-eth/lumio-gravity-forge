-- Reward Claims System Migration
-- Users can request to claim rewards when they reach 2000 G threshold
-- Admins review and approve claims, then send G tokens

-- Reward Claims Table
CREATE TABLE IF NOT EXISTS reward_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_wallet TEXT NOT NULL,
  claim_amount NUMERIC NOT NULL,
  engagement_amount NUMERIC DEFAULT 0,
  staking_amount NUMERIC DEFAULT 0,
  bootcamp_amount NUMERIC DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'completed'
  transaction_hash TEXT, -- Hash of the G token transfer
  notes TEXT, -- Admin notes
  requested_at TIMESTAMPTZ DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT, -- Admin wallet address
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add last_claim_date to user_commissions table
ALTER TABLE user_commissions 
ADD COLUMN IF NOT EXISTS last_claim_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS total_claims INTEGER DEFAULT 0;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_reward_claims_user_wallet ON reward_claims(user_wallet);
CREATE INDEX IF NOT EXISTS idx_reward_claims_status ON reward_claims(status);
CREATE INDEX IF NOT EXISTS idx_reward_claims_requested_at ON reward_claims(requested_at);

-- Enable RLS
ALTER TABLE reward_claims ENABLE ROW LEVEL SECURITY;

-- RLS Policies for reward claims
CREATE POLICY "Users can view their own claims"
  ON reward_claims FOR SELECT
  USING (user_wallet = current_setting('request.jwt.claim.wallet_address', true));

CREATE POLICY "Users can create their own claims"
  ON reward_claims FOR INSERT
  WITH CHECK (user_wallet = current_setting('request.jwt.claim.wallet_address', true));

CREATE POLICY "Admins can view all claims"
  ON reward_claims FOR SELECT
  USING (current_setting('request.jwt.claim.role', true) = 'admin');

CREATE POLICY "Admins can update all claims"
  ON reward_claims FOR UPDATE
  USING (current_setting('request.jwt.claim.role', true) = 'admin');

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_reward_claims_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
CREATE TRIGGER update_reward_claims_updated_at
  BEFORE UPDATE ON reward_claims
  FOR EACH ROW
  EXECUTE FUNCTION update_reward_claims_updated_at();

-- Function to handle claim completion (called by admin after sending G)
CREATE OR REPLACE FUNCTION complete_reward_claim(
  p_claim_id UUID,
  p_transaction_hash TEXT,
  p_admin_wallet TEXT
)
RETURNS VOID AS $$
DECLARE
  v_claim reward_claims%ROWTYPE;
BEGIN
  -- Get claim details
  SELECT * INTO v_claim FROM reward_claims WHERE id = p_claim_id;
  
  IF v_claim IS NULL THEN
    RAISE EXCEPTION 'Claim not found';
  END IF;
  
  IF v_claim.status != 'approved' THEN
    RAISE EXCEPTION 'Claim must be approved before completion';
  END IF;
  
  -- Update claim as completed
  UPDATE reward_claims
  SET 
    status = 'completed',
    transaction_hash = p_transaction_hash,
    completed_at = NOW()
  WHERE id = p_claim_id;
  
  -- Update user_commissions
  UPDATE user_commissions
  SET 
    lifetime_claimed = lifetime_claimed + v_claim.claim_amount,
    last_claim_date = NOW(),
    total_claims = total_claims + 1,
    updated_at = NOW()
  WHERE user_wallet = v_claim.user_wallet;
  
  -- Note: The useRewardCalculator will recalculate pending amounts automatically
  -- on next refresh since it calculates from source data
  
END;
$$ LANGUAGE plpgsql;

-- Function to get pending claims count for admin dashboard
CREATE OR REPLACE FUNCTION get_pending_claims_count()
RETURNS INTEGER AS $$
BEGIN
  RETURN (SELECT COUNT(*) FROM reward_claims WHERE status = 'pending');
END;
$$ LANGUAGE plpgsql;

-- Function to check if user can claim (has >= 2000 G)
CREATE OR REPLACE FUNCTION can_user_claim(p_user_wallet TEXT, p_pending_amount NUMERIC)
RETURNS BOOLEAN AS $$
BEGIN
  -- Check if user has >= 2000 G pending
  IF p_pending_amount < 2000 THEN
    RETURN FALSE;
  END IF;
  
  -- Check if user has any pending or approved claims
  IF EXISTS (
    SELECT 1 FROM reward_claims 
    WHERE user_wallet = p_user_wallet 
    AND status IN ('pending', 'approved')
  ) THEN
    RETURN FALSE;
  END IF;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;
