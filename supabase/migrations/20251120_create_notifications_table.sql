-- Create notifications table for unified notification system
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'like',
    'follow',
    'buy',
    'sell',
    'list',
    'delist',
    'bid',
    'auction_start',
    'auction_end',
    'auction_won',
    'auction_outbid',
    'offer_received',
    'offer_accepted',
    'transfer'
  )),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  
  -- NFT/Collection related data
  nft_image_url TEXT,
  nft_name TEXT,
  collection_address TEXT,
  token_id TEXT,
  
  -- Transaction data
  price TEXT,
  currency TEXT DEFAULT 'G',
  from_address TEXT,
  to_address TEXT,
  transaction_hash TEXT,
  
  -- Metadata
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read) WHERE is_read = false;

-- RLS Policies
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Users can only see their own notifications
CREATE POLICY "Users can view own notifications"
  ON notifications
  FOR SELECT
  USING (auth.uid()::text = user_id::text OR user_id IN (
    SELECT id FROM users WHERE wallet_address ILIKE (
      SELECT wallet_address FROM users WHERE id::text = auth.uid()::text
    )
  ));

-- Users can mark their own notifications as read
CREATE POLICY "Users can update own notifications"
  ON notifications
  FOR UPDATE
  USING (auth.uid()::text = user_id::text OR user_id IN (
    SELECT id FROM users WHERE wallet_address ILIKE (
      SELECT wallet_address FROM users WHERE id::text = auth.uid()::text
    )
  ));

-- System can create notifications for any user
CREATE POLICY "System can create notifications"
  ON notifications
  FOR INSERT
  WITH CHECK (true);

-- Add comment
COMMENT ON TABLE notifications IS 'Unified notification system for all platform activities including likes, follows, marketplace actions, and auctions';
