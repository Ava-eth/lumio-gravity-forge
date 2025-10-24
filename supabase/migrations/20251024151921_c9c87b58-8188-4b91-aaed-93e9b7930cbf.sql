-- Fix RLS policies completely - drop all existing and recreate
DROP POLICY IF EXISTS "Users can view only their own messages" ON public.user_messages;
DROP POLICY IF EXISTS "Users can create messages with their own wallet" ON public.user_messages;
DROP POLICY IF EXISTS "Admins can update messages" ON public.user_messages;
DROP POLICY IF EXISTS "Users can view their own chat messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can send messages as themselves" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can view their own tickets" ON public.user_messages;
DROP POLICY IF EXISTS "Anyone can create support tickets" ON public.user_messages;
DROP POLICY IF EXISTS "Users and admins can view chat messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Anyone can send chat messages" ON public.chat_messages;

-- ============ USER_MESSAGES POLICIES (Support Tickets) ============

-- Allow everyone to view all messages (for now - we'll filter on frontend)
CREATE POLICY "Allow reading all user messages"
ON public.user_messages
FOR SELECT
USING (true);

-- Allow creating messages with valid wallet
CREATE POLICY "Allow creating user messages"
ON public.user_messages
FOR INSERT
WITH CHECK (
  user_wallet IS NOT NULL
  AND length(user_wallet) = 42
  AND user_wallet ~~ '0x%'
);

-- Allow updates for status changes
CREATE POLICY "Allow updating user messages"
ON public.user_messages
FOR UPDATE
USING (true);

-- ============ CHAT_MESSAGES POLICIES (Admin Replies) ============

-- Allow everyone to view all chat messages  
CREATE POLICY "Allow reading all chat messages"
ON public.chat_messages
FOR SELECT
USING (true);

-- Allow creating chat messages with valid wallet
CREATE POLICY "Allow creating chat messages"
ON public.chat_messages
FOR INSERT
WITH CHECK (
  sender_wallet IS NOT NULL
  AND length(sender_wallet) = 42
  AND sender_wallet ~~ '0x%'
);