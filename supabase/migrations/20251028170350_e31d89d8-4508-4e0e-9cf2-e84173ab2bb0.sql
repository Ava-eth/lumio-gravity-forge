-- Drop existing policies on support_messages
DROP POLICY IF EXISTS "Admins can send messages" ON support_messages;
DROP POLICY IF EXISTS "Admins can view all messages" ON support_messages;
DROP POLICY IF EXISTS "Users can send messages to their tickets" ON support_messages;
DROP POLICY IF EXISTS "Users can view messages in their tickets" ON support_messages;

-- Create new policies that work with wallet addresses
CREATE POLICY "Users can send messages to their tickets"
ON support_messages
FOR INSERT
WITH CHECK (
  sender_wallet IS NOT NULL
  AND ticket_id IN (
    SELECT id FROM support_tickets
    WHERE user_wallet = sender_wallet
  )
);

CREATE POLICY "Users can view messages in their tickets"
ON support_messages
FOR SELECT
USING (
  ticket_id IN (
    SELECT id FROM support_tickets
    WHERE user_wallet = sender_wallet
  )
);

CREATE POLICY "Admins can send messages"
ON support_messages
FOR INSERT
WITH CHECK (
  sender_wallet IN (
    SELECT wallet_address FROM admin_wallets
    WHERE ((privileges->>'platform_admin')::boolean = true)
  )
);

CREATE POLICY "Admins can view all messages"
ON support_messages
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM admin_wallets
    WHERE wallet_address = sender_wallet
    AND ((privileges->>'platform_admin')::boolean = true)
  )
  OR ticket_id IN (
    SELECT id FROM support_tickets
    WHERE user_wallet = sender_wallet
  )
);