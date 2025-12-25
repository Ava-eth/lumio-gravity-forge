-- Add LP minting columns to user_contracts
ALTER TABLE user_contracts 
ADD COLUMN IF NOT EXISTS lp_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS lp_price INTEGER DEFAULT 0;

-- Create LP transactions table for tracking LP purchases
CREATE TABLE IF NOT EXISTS lp_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_wallet TEXT NOT NULL,
    collection_address TEXT NOT NULL,
    token_id TEXT,
    transaction_type TEXT NOT NULL CHECK (transaction_type IN ('mint', 'purchase', 'reward', 'transfer')),
    lp_amount INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'failed')),
    tx_hash TEXT,
    external_reference_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create LP balances cache table
CREATE TABLE IF NOT EXISTS lp_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_wallet TEXT NOT NULL UNIQUE,
    balance INTEGER NOT NULL DEFAULT 0,
    total_earned INTEGER NOT NULL DEFAULT 0,
    total_spent INTEGER NOT NULL DEFAULT 0,
    last_synced_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE lp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE lp_balances ENABLE ROW LEVEL SECURITY;

-- RLS Policies for lp_transactions
CREATE POLICY "Users can view their own LP transactions"
ON lp_transactions FOR SELECT
USING (LOWER(user_wallet) = LOWER(current_setting('request.jwt.claim.wallet_address', true)));

CREATE POLICY "Users can insert their own LP transactions"
ON lp_transactions FOR INSERT
WITH CHECK (user_wallet IS NOT NULL);

CREATE POLICY "Public can view LP transactions"
ON lp_transactions FOR SELECT
USING (true);

-- RLS Policies for lp_balances
CREATE POLICY "Users can view their own LP balance"
ON lp_balances FOR SELECT
USING (LOWER(user_wallet) = LOWER(current_setting('request.jwt.claim.wallet_address', true)));

CREATE POLICY "Public can view LP balances"
ON lp_balances FOR SELECT
USING (true);

CREATE POLICY "System can manage LP balances"
ON lp_balances FOR ALL
USING (true);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_lp_transactions_user ON lp_transactions(user_wallet);
CREATE INDEX IF NOT EXISTS idx_lp_transactions_collection ON lp_transactions(collection_address);
CREATE INDEX IF NOT EXISTS idx_lp_balances_wallet ON lp_balances(user_wallet);

-- Update timestamp trigger for lp_transactions
CREATE OR REPLACE FUNCTION update_lp_transactions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_lp_transactions_timestamp
    BEFORE UPDATE ON lp_transactions
    FOR EACH ROW
    EXECUTE FUNCTION update_lp_transactions_updated_at();