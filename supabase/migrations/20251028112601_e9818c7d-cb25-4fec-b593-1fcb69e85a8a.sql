-- Create support ticket system with one active ticket per user
CREATE TYPE support_ticket_status AS ENUM ('open', 'in_progress', 'resolved', 'closed');
CREATE TYPE support_priority AS ENUM ('low', 'normal', 'high', 'urgent');

-- Support tickets table
CREATE TABLE IF NOT EXISTS support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_wallet TEXT NOT NULL,
  subject TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  priority support_priority DEFAULT 'normal',
  status support_ticket_status DEFAULT 'open',
  last_message_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_admin_response_at TIMESTAMP WITH TIME ZONE,
  assigned_admin_wallet TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at TIMESTAMP WITH TIME ZONE
);

-- Support messages table
CREATE TABLE IF NOT EXISTS support_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_wallet TEXT NOT NULL,
  message TEXT NOT NULL,
  is_admin BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create unique constraint: one open ticket per user
CREATE UNIQUE INDEX unique_open_ticket_per_user 
ON support_tickets(user_wallet) 
WHERE status IN ('open', 'in_progress');

-- Enable RLS
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_messages ENABLE ROW LEVEL SECURITY;

-- RLS Policies for support_tickets
CREATE POLICY "Users can view their own tickets"
  ON support_tickets FOR SELECT
  USING (user_wallet IS NOT NULL);

CREATE POLICY "Users can create tickets"
  ON support_tickets FOR INSERT
  WITH CHECK (user_wallet IS NOT NULL);

CREATE POLICY "Users can update their own tickets"
  ON support_tickets FOR UPDATE
  USING (user_wallet IS NOT NULL);

CREATE POLICY "Admins can view all tickets"
  ON support_tickets FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address = current_setting('request.jwt.claim.wallet_address'::text, true)
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

CREATE POLICY "Admins can update all tickets"
  ON support_tickets FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address = current_setting('request.jwt.claim.wallet_address'::text, true)
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

-- RLS Policies for support_messages
CREATE POLICY "Users can view messages in their tickets"
  ON support_messages FOR SELECT
  USING (
    ticket_id IN (
      SELECT id FROM support_tickets
      WHERE user_wallet = current_setting('request.jwt.claim.wallet_address'::text, true)
    )
  );

CREATE POLICY "Users can send messages to their tickets"
  ON support_messages FOR INSERT
  WITH CHECK (
    ticket_id IN (
      SELECT id FROM support_tickets
      WHERE user_wallet = current_setting('request.jwt.claim.wallet_address'::text, true)
    )
  );

CREATE POLICY "Admins can view all messages"
  ON support_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address = current_setting('request.jwt.claim.wallet_address'::text, true)
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

CREATE POLICY "Admins can send messages"
  ON support_messages FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address = current_setting('request.jwt.claim.wallet_address'::text, true)
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

-- Function to get user's active ticket
CREATE OR REPLACE FUNCTION get_user_active_ticket(p_user_wallet TEXT)
RETURNS TABLE(
  ticket_id UUID,
  subject TEXT,
  category TEXT,
  priority TEXT,
  status TEXT,
  created_at TIMESTAMP WITH TIME ZONE,
  last_message_at TIMESTAMP WITH TIME ZONE,
  unread_admin_messages BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    st.id as ticket_id,
    st.subject,
    st.category,
    st.priority::text,
    st.status::text,
    st.created_at,
    st.last_message_at,
    COUNT(sm.id) FILTER (WHERE sm.is_admin = true AND sm.created_at > st.last_admin_response_at) as unread_admin_messages
  FROM support_tickets st
  LEFT JOIN support_messages sm ON st.id = sm.ticket_id
  WHERE st.user_wallet = p_user_wallet
    AND st.status IN ('open', 'in_progress')
  GROUP BY st.id
  ORDER BY st.last_message_at DESC
  LIMIT 1;
END;
$$;

-- Function to get ticket messages (masks admin identity)
CREATE OR REPLACE FUNCTION get_ticket_messages(p_ticket_id UUID, p_requester_wallet TEXT)
RETURNS TABLE(
  message_id UUID,
  message TEXT,
  sender_display TEXT,
  is_admin BOOLEAN,
  created_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin BOOLEAN;
  v_ticket_owner TEXT;
BEGIN
  -- Check if requester is admin
  SELECT EXISTS (
    SELECT 1 FROM admin_wallets
    WHERE wallet_address = p_requester_wallet
    AND ((privileges ->> 'platform_admin')::boolean = true)
  ) INTO v_is_admin;
  
  -- Get ticket owner
  SELECT user_wallet INTO v_ticket_owner
  FROM support_tickets
  WHERE id = p_ticket_id;
  
  -- Verify access
  IF NOT v_is_admin AND v_ticket_owner != p_requester_wallet THEN
    RAISE EXCEPTION 'Access denied';
  END IF;
  
  RETURN QUERY
  SELECT 
    sm.id as message_id,
    sm.message,
    CASE 
      WHEN sm.is_admin THEN 'Support'
      ELSE COALESCE(
        (SELECT display_name FROM users WHERE wallet_address = sm.sender_wallet),
        sm.sender_wallet
      )
    END as sender_display,
    sm.is_admin,
    sm.created_at
  FROM support_messages sm
  WHERE sm.ticket_id = p_ticket_id
  ORDER BY sm.created_at ASC;
END;
$$;

-- Indexes for performance
CREATE INDEX idx_support_tickets_user ON support_tickets(user_wallet);
CREATE INDEX idx_support_tickets_status ON support_tickets(status);
CREATE INDEX idx_support_tickets_last_message ON support_tickets(last_message_at DESC);
CREATE INDEX idx_support_messages_ticket ON support_messages(ticket_id);
CREATE INDEX idx_support_messages_created ON support_messages(created_at);

-- Triggers for updated_at
CREATE TRIGGER update_support_tickets_updated_at
  BEFORE UPDATE ON support_tickets
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Trigger to update ticket's last_message_at
CREATE OR REPLACE FUNCTION update_ticket_last_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE support_tickets
  SET 
    last_message_at = NEW.created_at,
    last_admin_response_at = CASE WHEN NEW.is_admin THEN NEW.created_at ELSE last_admin_response_at END,
    updated_at = NOW()
  WHERE id = NEW.ticket_id;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_ticket_on_new_message
  AFTER INSERT ON support_messages
  FOR EACH ROW
  EXECUTE FUNCTION update_ticket_last_message();