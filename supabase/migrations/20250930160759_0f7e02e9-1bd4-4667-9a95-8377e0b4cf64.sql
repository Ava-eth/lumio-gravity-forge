-- Create chat_messages table for real-time messaging (if not exists)
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_wallet TEXT NOT NULL,
  receiver_wallet TEXT,
  message TEXT NOT NULL,
  read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add indexes for better query performance (drop and recreate to ensure they exist)
DROP INDEX IF EXISTS idx_chat_messages_sender;
DROP INDEX IF EXISTS idx_chat_messages_receiver;
DROP INDEX IF EXISTS idx_chat_messages_created_at;

CREATE INDEX idx_chat_messages_sender ON chat_messages(sender_wallet);
CREATE INDEX idx_chat_messages_receiver ON chat_messages(receiver_wallet);
CREATE INDEX idx_chat_messages_created_at ON chat_messages(created_at DESC);

-- Enable RLS
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own messages" ON chat_messages;
DROP POLICY IF EXISTS "Users can send messages" ON chat_messages;
DROP POLICY IF EXISTS "Users can update their own messages" ON chat_messages;

-- RLS Policies for chat messages
CREATE POLICY "Users can view their own messages"
  ON public.chat_messages
  FOR SELECT
  USING (
    sender_wallet IS NOT NULL AND 
    (sender_wallet = current_setting('request.jwt.claim.wallet_address', true) OR
     receiver_wallet = current_setting('request.jwt.claim.wallet_address', true) OR
     receiver_wallet IS NULL)
  );

CREATE POLICY "Users can send messages"
  ON public.chat_messages
  FOR INSERT
  WITH CHECK (sender_wallet IS NOT NULL);

CREATE POLICY "Users can update their own messages"
  ON public.chat_messages
  FOR UPDATE
  USING (sender_wallet = current_setting('request.jwt.claim.wallet_address', true));

-- Add custom_url and custom_action to collections for spotlight configuration
ALTER TABLE public.collections
ADD COLUMN IF NOT EXISTS spotlight_url TEXT,
ADD COLUMN IF NOT EXISTS spotlight_action TEXT DEFAULT 'view_creator';

-- Enable realtime for chat_messages
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;