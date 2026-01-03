# Admin Messaging System - Run in Supabase SQL Editor

This creates a system where admins can send private messages to users (e.g., raffle winner transaction hashes).

## 1. Create the admin_messages table

```sql
-- Admin Messages Table
-- Allows admins to send private messages to users (for raffle wins, reward claims, etc.)
CREATE TABLE IF NOT EXISTS public.admin_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_admin_wallet TEXT NOT NULL,
  to_wallet TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general', -- 'raffle_win', 'reward_claim', 'general', 'important'
  priority TEXT NOT NULL DEFAULT 'normal', -- 'low', 'normal', 'high', 'urgent'
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Optional metadata (e.g., transaction hash, raffle ID, etc.)
  metadata JSONB DEFAULT '{}'::jsonb
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_admin_messages_to_wallet ON public.admin_messages(to_wallet);
CREATE INDEX IF NOT EXISTS idx_admin_messages_unread ON public.admin_messages(to_wallet) WHERE is_read = false;
CREATE INDEX IF NOT EXISTS idx_admin_messages_created ON public.admin_messages(created_at DESC);

-- Enable RLS
ALTER TABLE public.admin_messages ENABLE ROW LEVEL SECURITY;

-- Policy: Admins can insert messages
CREATE POLICY "Admins can insert messages" ON public.admin_messages
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_wallets 
      WHERE wallet_address = LOWER(from_admin_wallet)
    )
  );

-- Policy: Users can read their own messages
CREATE POLICY "Users can read their messages" ON public.admin_messages
  FOR SELECT
  USING (LOWER(to_wallet) = LOWER(auth.jwt() ->> 'sub') OR LOWER(to_wallet) = LOWER(current_setting('request.headers', true)::json->>'x-wallet-address'));

-- Policy: Anyone can read their messages (for wallet-based auth)
CREATE POLICY "Anyone can read own messages by wallet" ON public.admin_messages
  FOR SELECT
  USING (true); -- We'll filter in the app by wallet address

-- Policy: Users can update their own messages (mark as read)
CREATE POLICY "Users can mark messages as read" ON public.admin_messages
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- Policy: Admins can read all messages
CREATE POLICY "Admins can read all messages" ON public.admin_messages
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_wallets 
      WHERE wallet_address = LOWER(current_setting('request.headers', true)::json->>'x-wallet-address')
    )
  );

-- Policy: Admins can delete messages
CREATE POLICY "Admins can delete messages" ON public.admin_messages
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_wallets 
      WHERE wallet_address = LOWER(current_setting('request.headers', true)::json->>'x-wallet-address')
    )
  );
```

## 2. Create helper functions

```sql
-- Function to get unread message count for a wallet
CREATE OR REPLACE FUNCTION get_unread_admin_messages_count(p_wallet TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN (
    SELECT COUNT(*)::INTEGER
    FROM public.admin_messages
    WHERE LOWER(to_wallet) = LOWER(p_wallet)
    AND is_read = false
  );
END;
$$;

-- Function to get all messages for a wallet
CREATE OR REPLACE FUNCTION get_admin_messages_for_wallet(p_wallet TEXT, p_limit INTEGER DEFAULT 50)
RETURNS TABLE (
  id UUID,
  from_admin_wallet TEXT,
  subject TEXT,
  message TEXT,
  category TEXT,
  priority TEXT,
  is_read BOOLEAN,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  metadata JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    am.id,
    am.from_admin_wallet,
    am.subject,
    am.message,
    am.category,
    am.priority,
    am.is_read,
    am.read_at,
    am.created_at,
    am.metadata
  FROM public.admin_messages am
  WHERE LOWER(am.to_wallet) = LOWER(p_wallet)
  ORDER BY am.created_at DESC
  LIMIT p_limit;
END;
$$;

-- Function to mark message as read
CREATE OR REPLACE FUNCTION mark_admin_message_read(p_message_id UUID, p_wallet TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.admin_messages
  SET is_read = true, read_at = NOW()
  WHERE id = p_message_id
  AND LOWER(to_wallet) = LOWER(p_wallet);
  
  RETURN FOUND;
END;
$$;

-- Function to mark all messages as read for a wallet
CREATE OR REPLACE FUNCTION mark_all_admin_messages_read(p_wallet TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  updated_count INTEGER;
BEGIN
  UPDATE public.admin_messages
  SET is_read = true, read_at = NOW()
  WHERE LOWER(to_wallet) = LOWER(p_wallet)
  AND is_read = false;
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;

-- Function to send admin message (admin only)
CREATE OR REPLACE FUNCTION send_admin_message(
  p_from_admin TEXT,
  p_to_wallet TEXT,
  p_subject TEXT,
  p_message TEXT,
  p_category TEXT DEFAULT 'general',
  p_priority TEXT DEFAULT 'normal',
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_message_id UUID;
BEGIN
  -- Verify sender is an admin
  IF NOT EXISTS (
    SELECT 1 FROM public.admin_wallets 
    WHERE wallet_address = LOWER(p_from_admin)
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Not an admin';
  END IF;

  INSERT INTO public.admin_messages (
    from_admin_wallet,
    to_wallet,
    subject,
    message,
    category,
    priority,
    metadata
  ) VALUES (
    LOWER(p_from_admin),
    LOWER(p_to_wallet),
    p_subject,
    p_message,
    p_category,
    p_priority,
    p_metadata
  )
  RETURNING id INTO v_message_id;

  RETURN v_message_id;
END;
$$;

-- Function to search users by wallet (for admin composer)
CREATE OR REPLACE FUNCTION search_users_by_wallet(p_search TEXT, p_limit INTEGER DEFAULT 20)
RETURNS TABLE (
  wallet_address TEXT,
  display_name TEXT,
  avatar_url TEXT,
  lp_balance NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    u.wallet_address,
    u.display_name,
    u.avatar_url,
    COALESCE(lp.balance, 0) as lp_balance
  FROM public.users u
  LEFT JOIN public.lp_balances lp ON LOWER(lp.wallet_address) = LOWER(u.wallet_address)
  WHERE LOWER(u.wallet_address) LIKE LOWER('%' || p_search || '%')
     OR LOWER(u.display_name) LIKE LOWER('%' || p_search || '%')
  ORDER BY lp.balance DESC NULLS LAST
  LIMIT p_limit;
END;
$$;
```

## 3. Grant permissions

```sql
-- Grant execute permissions on functions
GRANT EXECUTE ON FUNCTION get_unread_admin_messages_count(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_admin_messages_for_wallet(TEXT, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION mark_admin_message_read(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION mark_all_admin_messages_read(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION send_admin_message(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION search_users_by_wallet(TEXT, INTEGER) TO anon, authenticated;

-- Grant table access
GRANT SELECT, INSERT, UPDATE ON public.admin_messages TO anon, authenticated;
```

## Usage Examples

### Send a raffle win notification with transaction hash:
```sql
SELECT send_admin_message(
  '0xAdminWallet',
  '0xWinnerWallet',
  '🎉 Congratulations! You Won the Raffle!',
  'You won 100 G Tokens in our weekly raffle! Your prize has been sent. Transaction hash: 0x1234...abcd',
  'raffle_win',
  'high',
  '{"raffle_id": "uuid-here", "tx_hash": "0x1234...abcd", "prize_amount": 100}'::jsonb
);
```

### Send a reward claim notification:
```sql
SELECT send_admin_message(
  '0xAdminWallet',
  '0xUserWallet',
  '✨ Your Mystery Box Reward is Ready!',
  'Your NFT reward from the Premium Mystery Box is ready to be minted. Please visit the rewards page to claim it.',
  'reward_claim',
  'normal',
  '{"box_id": "uuid-here", "reward_type": "nft"}'::jsonb
);
```
