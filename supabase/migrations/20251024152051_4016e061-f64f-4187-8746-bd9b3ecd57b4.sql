-- Fix RLS policies to work with wallet-based authentication
-- Drop ALL existing policies first
DROP POLICY IF EXISTS "Users can view only their own messages" ON public.user_messages;
DROP POLICY IF EXISTS "Users can create messages with their own wallet" ON public.user_messages;
DROP POLICY IF EXISTS "Users can view their own chat messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can send messages as themselves" ON public.chat_messages;
DROP POLICY IF EXISTS "Admins can update messages" ON public.user_messages;
DROP POLICY IF EXISTS "Admins can view all messages" ON public.user_messages;

-- user_messages: Support tickets - simplified policies
CREATE POLICY "Public can view all support tickets"
ON public.user_messages
FOR SELECT
USING (true);

CREATE POLICY "Public can create support tickets"
ON public.user_messages
FOR INSERT
WITH CHECK (
  user_wallet IS NOT NULL
  AND length(user_wallet) = 42
);

CREATE POLICY "Public can update support tickets"
ON public.user_messages
FOR UPDATE
USING (true);

-- chat_messages: Conversation messages - simplified policies  
DROP POLICY IF EXISTS "Users can view their own chat messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can send messages as themselves" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can view their own messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can send messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can update their own messages" ON public.chat_messages;

CREATE POLICY "Public can view all chat messages"
ON public.chat_messages
FOR SELECT
USING (true);

CREATE POLICY "Public can send chat messages"
ON public.chat_messages
FOR INSERT
WITH CHECK (
  sender_wallet IS NOT NULL
  AND length(sender_wallet) = 42
);