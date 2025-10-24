-- Fix critical security issues in user_messages table
-- Drop the overly permissive policies
DROP POLICY IF EXISTS "Users can view their own messages" ON public.user_messages;
DROP POLICY IF EXISTS "Users can create their own messages" ON public.user_messages;

-- Create secure policies that actually validate the user's wallet
CREATE POLICY "Users can view only their own messages"
ON public.user_messages
FOR SELECT
TO authenticated
USING (
  user_wallet = current_setting('request.jwt.claim.wallet_address'::text, true)
  OR EXISTS (
    SELECT 1 FROM admin_wallets aw
    WHERE aw.wallet_address = current_setting('request.jwt.claim.wallet_address'::text, true)
    AND ((aw.privileges ->> 'platform_admin')::boolean = true)
  )
);

CREATE POLICY "Users can create messages with their own wallet"
ON public.user_messages
FOR INSERT
TO authenticated
WITH CHECK (
  user_wallet = current_setting('request.jwt.claim.wallet_address'::text, true)
);

-- Fix critical security issues in chat_messages table
-- Drop the permissive policies
DROP POLICY IF EXISTS "Users can view their own messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can send messages" ON public.chat_messages;

-- Create secure policies for chat messages
CREATE POLICY "Users can view their own chat messages"
ON public.chat_messages
FOR SELECT
TO authenticated
USING (
  sender_wallet = current_setting('request.jwt.claim.wallet_address'::text, true)
  OR receiver_wallet = current_setting('request.jwt.claim.wallet_address'::text, true)
  OR EXISTS (
    SELECT 1 FROM admin_wallets aw
    WHERE aw.wallet_address = current_setting('request.jwt.claim.wallet_address'::text, true)
    AND ((aw.privileges ->> 'platform_admin')::boolean = true)
  )
);

CREATE POLICY "Users can send messages as themselves"
ON public.chat_messages
FOR INSERT
TO authenticated
WITH CHECK (
  sender_wallet = current_setting('request.jwt.claim.wallet_address'::text, true)
);

-- Add index for better performance on wallet address lookups
CREATE INDEX IF NOT EXISTS idx_user_messages_wallet ON public.user_messages(user_wallet);
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender ON public.chat_messages(sender_wallet);
CREATE INDEX IF NOT EXISTS idx_chat_messages_receiver ON public.chat_messages(receiver_wallet);

-- Add comment for clarity
COMMENT ON TABLE public.user_messages IS 'Support ticket system - users can only see their own tickets, admins see all';
COMMENT ON TABLE public.chat_messages IS 'Direct messaging - users can only see conversations they are part of';