-- Create user messages table for contact/support system
CREATE TABLE IF NOT EXISTS user_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_wallet TEXT NOT NULL,
  user_email TEXT,
  user_name TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  status TEXT DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'replied', 'resolved')),
  priority TEXT DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  admin_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_user_messages_status ON user_messages(status);
CREATE INDEX IF NOT EXISTS idx_user_messages_created_at ON user_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_messages_wallet ON user_messages(user_wallet);

-- Enable RLS
ALTER TABLE user_messages ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can create their own messages"
  ON user_messages
  FOR INSERT
  WITH CHECK (user_wallet IS NOT NULL);

CREATE POLICY "Users can view their own messages"
  ON user_messages
  FOR SELECT
  USING (user_wallet IS NOT NULL);

CREATE POLICY "Admins can view all messages"
  ON user_messages
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets aw
      JOIN users u ON u.wallet_address = aw.wallet_address
      WHERE u.wallet_address IS NOT NULL
      AND ((aw.privileges ->> 'platform_admin')::boolean = true)
    )
  );

CREATE POLICY "Admins can update messages"
  ON user_messages
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets aw
      JOIN users u ON u.wallet_address = aw.wallet_address
      WHERE u.wallet_address IS NOT NULL
      AND ((aw.privileges ->> 'platform_admin')::boolean = true)
    )
  );

-- Create external contracts table
CREATE TABLE IF NOT EXISTS external_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  contract_address TEXT NOT NULL,
  contract_name TEXT NOT NULL,
  contract_type TEXT NOT NULL,
  network TEXT DEFAULT 'ethereum',
  description TEXT,
  is_verified BOOLEAN DEFAULT false,
  added_by_admin BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(contract_address, network)
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_external_contracts_user ON external_contracts(user_id);
CREATE INDEX IF NOT EXISTS idx_external_contracts_address ON external_contracts(contract_address);

-- Enable RLS
ALTER TABLE external_contracts ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view all external contracts"
  ON external_contracts
  FOR SELECT
  USING (true);

CREATE POLICY "Users can add their own contracts"
  ON external_contracts
  FOR INSERT
  WITH CHECK (
    user_id IN (SELECT id FROM users WHERE wallet_address IS NOT NULL)
  );

CREATE POLICY "Users can update their own contracts"
  ON external_contracts
  FOR UPDATE
  USING (
    user_id IN (SELECT id FROM users WHERE wallet_address IS NOT NULL)
  );

CREATE POLICY "Users can delete their own contracts"
  ON external_contracts
  FOR DELETE
  USING (
    user_id IN (SELECT id FROM users WHERE wallet_address IS NOT NULL)
  );

CREATE POLICY "Admins can manage all contracts"
  ON external_contracts
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets aw
      JOIN users u ON u.wallet_address = aw.wallet_address
      WHERE u.wallet_address IS NOT NULL
      AND ((aw.privileges ->> 'platform_admin')::boolean = true)
    )
  );

-- Update trigger for updated_at
CREATE TRIGGER update_user_messages_updated_at
  BEFORE UPDATE ON user_messages
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_external_contracts_updated_at
  BEFORE UPDATE ON external_contracts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();