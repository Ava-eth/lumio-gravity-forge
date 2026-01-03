-- =====================================================
-- LP-BASED RAFFLE SYSTEM
-- Users buy tickets with LP, win G tokens
-- Duration: 2-8 hours per raffle
-- =====================================================

-- Add LP-based raffle columns to existing table
ALTER TABLE public.raffles 
  ADD COLUMN IF NOT EXISTS lp_cost_per_ticket INTEGER DEFAULT 50,
  ADD COLUMN IF NOT EXISTS g_token_prize NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS custom_prize TEXT,
  ADD COLUMN IF NOT EXISTS total_lp_spent INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_tickets_per_user INTEGER DEFAULT 100,
  ADD COLUMN IF NOT EXISTS claim_status TEXT CHECK (claim_status IN ('pending', 'processing', 'sent', 'claimed')) DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS claim_deadline TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS processing_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS admin_notes TEXT;

-- Track LP tickets separately
CREATE TABLE IF NOT EXISTS public.lp_raffle_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  raffle_id UUID NOT NULL REFERENCES public.raffles(id) ON DELETE CASCADE,
  user_wallet TEXT NOT NULL,
  
  -- Purchase details
  tickets_bought INTEGER NOT NULL DEFAULT 1,
  lp_spent INTEGER NOT NULL,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- LP transaction reference (from bot API)
  transaction_id TEXT,
  
  CONSTRAINT positive_tickets CHECK (tickets_bought > 0),
  CONSTRAINT positive_lp CHECK (lp_spent > 0)
);

CREATE INDEX IF NOT EXISTS idx_lp_raffle_tickets_raffle ON public.lp_raffle_tickets(raffle_id);
CREATE INDEX IF NOT EXISTS idx_lp_raffle_tickets_user ON public.lp_raffle_tickets(user_wallet);
CREATE INDEX IF NOT EXISTS idx_lp_raffle_tickets_raffle_user ON public.lp_raffle_tickets(raffle_id, user_wallet);

-- =====================================================
-- BUY RAFFLE TICKETS WITH LP
-- =====================================================
CREATE OR REPLACE FUNCTION public.buy_raffle_tickets(
  p_wallet_address TEXT,
  p_raffle_id UUID,
  p_ticket_count INTEGER,
  p_transaction_id TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_raffle RECORD;
  v_total_cost INTEGER;
  v_user_total_tickets INTEGER;
  v_new_ticket_id UUID;
BEGIN
  -- Validate ticket count
  IF p_ticket_count < 1 THEN
    RETURN json_build_object('success', false, 'reason', 'Must buy at least 1 ticket');
  END IF;
  
  -- Get raffle details
  SELECT * INTO v_raffle FROM public.raffles WHERE id = p_raffle_id;
  
  IF v_raffle IS NULL THEN
    RETURN json_build_object('success', false, 'reason', 'Raffle not found');
  END IF;
  
  IF v_raffle.status != 'active' THEN
    RETURN json_build_object('success', false, 'reason', 'Raffle is not active');
  END IF;
  
  -- Check if raffle has ended
  IF NOW() > v_raffle.end_date THEN
    RETURN json_build_object('success', false, 'reason', 'Raffle has ended');
  END IF;
  
  -- Calculate cost
  v_total_cost := p_ticket_count * v_raffle.lp_cost_per_ticket;
  
  -- Check max tickets per user
  SELECT COALESCE(SUM(tickets_bought), 0) INTO v_user_total_tickets
  FROM public.lp_raffle_tickets
  WHERE raffle_id = p_raffle_id AND lower(user_wallet) = lower(p_wallet_address);
  
  IF v_user_total_tickets + p_ticket_count > v_raffle.max_tickets_per_user THEN
    RETURN json_build_object(
      'success', false, 
      'reason', format('Max %s tickets per user. You have %s', v_raffle.max_tickets_per_user, v_user_total_tickets)
    );
  END IF;
  
  -- Create ticket purchase record
  INSERT INTO public.lp_raffle_tickets (
    raffle_id, user_wallet, tickets_bought, lp_spent, transaction_id
  ) VALUES (
    p_raffle_id, lower(p_wallet_address), p_ticket_count, v_total_cost, p_transaction_id
  ) RETURNING id INTO v_new_ticket_id;
  
  -- Update raffle totals
  UPDATE public.raffles
  SET 
    total_lp_spent = COALESCE(total_lp_spent, 0) + v_total_cost,
    total_entries = COALESCE(total_entries, 0) + p_ticket_count,
    updated_at = NOW()
  WHERE id = p_raffle_id;
  
  -- Upsert raffle_entries for leaderboard
  INSERT INTO public.raffle_entries (raffle_id, user_wallet, ticket_count, last_checked_at)
  VALUES (p_raffle_id, lower(p_wallet_address), p_ticket_count, NOW())
  ON CONFLICT (raffle_id, user_wallet)
  DO UPDATE SET
    ticket_count = raffle_entries.ticket_count + p_ticket_count,
    last_checked_at = NOW(),
    updated_at = NOW();
  
  RETURN json_build_object(
    'success', true,
    'ticket_id', v_new_ticket_id,
    'tickets_bought', p_ticket_count,
    'lp_spent', v_total_cost,
    'total_tickets', v_user_total_tickets + p_ticket_count,
    'message', format('Bought %s ticket(s) for %s LP!', p_ticket_count, v_total_cost)
  );
END;
$$;

-- =====================================================
-- GET RAFFLE PARTICIPANTS LIST
-- =====================================================
CREATE OR REPLACE FUNCTION public.get_raffle_participants(p_raffle_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_participants JSON;
  v_stats RECORD;
BEGIN
  -- Get participant list with ticket counts
  SELECT json_agg(
    json_build_object(
      'wallet', user_wallet,
      'tickets', ticket_count,
      'last_active', last_checked_at
    ) ORDER BY ticket_count DESC
  ) INTO v_participants
  FROM public.raffle_entries
  WHERE raffle_id = p_raffle_id AND ticket_count > 0;
  
  -- Get stats
  SELECT 
    COALESCE(SUM(ticket_count), 0) as total_tickets,
    COUNT(DISTINCT user_wallet) as unique_participants,
    COALESCE(MAX(ticket_count), 0) as max_tickets
  INTO v_stats
  FROM public.raffle_entries
  WHERE raffle_id = p_raffle_id AND ticket_count > 0;
  
  RETURN json_build_object(
    'participants', COALESCE(v_participants, '[]'::json),
    'total_tickets', v_stats.total_tickets,
    'unique_participants', v_stats.unique_participants,
    'top_holder_tickets', v_stats.max_tickets
  );
END;
$$;

-- =====================================================
-- PICK RAFFLE WINNER (Admin only - weighted random)
-- =====================================================
CREATE OR REPLACE FUNCTION public.pick_raffle_winner(p_raffle_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_raffle RECORD;
  v_total_tickets INTEGER;
  v_random_ticket INTEGER;
  v_cumulative INTEGER := 0;
  v_winner RECORD;
  v_entry RECORD;
BEGIN
  -- Get raffle
  SELECT * INTO v_raffle FROM public.raffles WHERE id = p_raffle_id;
  
  IF v_raffle IS NULL THEN
    RETURN json_build_object('success', false, 'reason', 'Raffle not found');
  END IF;
  
  IF v_raffle.status != 'ended' AND v_raffle.status != 'active' THEN
    RETURN json_build_object('success', false, 'reason', 'Raffle must be ended to pick winner');
  END IF;
  
  -- Get total tickets
  SELECT COALESCE(SUM(ticket_count), 0) INTO v_total_tickets
  FROM public.raffle_entries
  WHERE raffle_id = p_raffle_id AND ticket_count > 0;
  
  IF v_total_tickets = 0 THEN
    RETURN json_build_object('success', false, 'reason', 'No participants');
  END IF;
  
  -- Pick random ticket number
  v_random_ticket := floor(random() * v_total_tickets)::INTEGER;
  
  -- Find winner
  FOR v_entry IN
    SELECT * FROM public.raffle_entries
    WHERE raffle_id = p_raffle_id AND ticket_count > 0
    ORDER BY user_wallet
  LOOP
    v_cumulative := v_cumulative + v_entry.ticket_count;
    IF v_cumulative > v_random_ticket THEN
      v_winner := v_entry;
      EXIT;
    END IF;
  END LOOP;
  
  -- Update raffle
  UPDATE public.raffles
  SET 
    winner_wallet = v_winner.user_wallet,
    winner_ticket_count = v_winner.ticket_count,
    status = 'completed',
    claim_status = 'pending',
    claim_deadline = NOW() + INTERVAL '7 hours',
    updated_at = NOW()
  WHERE id = p_raffle_id;
  
  -- Record winner
  INSERT INTO public.raffle_winners (
    raffle_id, winner_wallet, ticket_count, total_entries, prize_description
  ) VALUES (
    p_raffle_id, 
    v_winner.user_wallet, 
    v_winner.ticket_count, 
    v_total_tickets,
    v_raffle.prize_description
  );
  
  RETURN json_build_object(
    'success', true,
    'winner', v_winner.user_wallet,
    'ticket_count', v_winner.ticket_count,
    'total_tickets', v_total_tickets,
    'win_probability', round((v_winner.ticket_count::numeric / v_total_tickets * 100), 2)
  );
END;
$$;

-- =====================================================
-- GET LP RAFFLE SUMMARY FOR UI
-- =====================================================
CREATE OR REPLACE FUNCTION public.get_lp_raffle_summary(p_raffle_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_raffle RECORD;
  v_stats RECORD;
  v_time_remaining INTERVAL;
BEGIN
  SELECT * INTO v_raffle FROM public.raffles WHERE id = p_raffle_id;
  
  IF v_raffle IS NULL THEN
    RETURN json_build_object('success', false, 'reason', 'Raffle not found');
  END IF;
  
  SELECT 
    COALESCE(SUM(ticket_count), 0) as total_tickets,
    COUNT(DISTINCT user_wallet) as unique_participants,
    COALESCE(SUM(lp_spent), 0) as total_lp_from_tickets
  INTO v_stats
  FROM public.lp_raffle_tickets
  WHERE raffle_id = p_raffle_id;
  
  v_time_remaining := v_raffle.end_date - NOW();
  
  RETURN json_build_object(
    'success', true,
    'raffle', json_build_object(
      'id', v_raffle.id,
      'title', v_raffle.title,
      'description', v_raffle.description,
      'status', v_raffle.status,
      'lp_cost_per_ticket', v_raffle.lp_cost_per_ticket,
      'g_token_prize', v_raffle.g_token_prize,
      'custom_prize', v_raffle.custom_prize,
      'max_tickets_per_user', v_raffle.max_tickets_per_user,
      'start_date', v_raffle.start_date,
      'end_date', v_raffle.end_date,
      'winner_wallet', v_raffle.winner_wallet,
      'claim_status', v_raffle.claim_status
    ),
    'stats', json_build_object(
      'total_tickets', v_stats.total_tickets,
      'total_lp_spent', v_stats.total_lp_from_tickets,
      'unique_participants', v_stats.unique_participants
    ),
    'time_remaining', json_build_object(
      'total_seconds', EXTRACT(EPOCH FROM GREATEST(v_time_remaining, INTERVAL '0 seconds'))::INTEGER,
      'hours', EXTRACT(HOUR FROM GREATEST(v_time_remaining, INTERVAL '0 seconds'))::INTEGER,
      'minutes', EXTRACT(MINUTE FROM GREATEST(v_time_remaining, INTERVAL '0 seconds'))::INTEGER,
      'seconds', EXTRACT(SECOND FROM GREATEST(v_time_remaining, INTERVAL '0 seconds'))::INTEGER,
      'is_ended', v_time_remaining <= INTERVAL '0 seconds'
    )
  );
END;
$$;

-- =====================================================
-- RLS POLICIES
-- =====================================================
ALTER TABLE public.lp_raffle_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view raffle tickets" ON public.lp_raffle_tickets
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can buy tickets" ON public.lp_raffle_tickets
  FOR INSERT WITH CHECK (true);

-- =====================================================
-- GRANTS
-- =====================================================
GRANT SELECT ON public.lp_raffle_tickets TO authenticated, anon;
GRANT INSERT ON public.lp_raffle_tickets TO authenticated;
GRANT EXECUTE ON FUNCTION public.buy_raffle_tickets(TEXT, UUID, INTEGER, TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_raffle_participants(UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_lp_raffle_summary(UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.pick_raffle_winner(UUID) TO authenticated;
