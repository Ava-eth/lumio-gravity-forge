-- Fix pick_raffle_winner function to include winner_name
-- Run this in Supabase SQL Editor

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
  v_winner_name TEXT;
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

  -- Get winner's display name from users table
  SELECT COALESCE(display_name, 'Lumio User') INTO v_winner_name
  FROM public.users
  WHERE wallet_address = v_winner.user_wallet;
  
  -- Fallback if user not found
  IF v_winner_name IS NULL THEN
    v_winner_name := 'Lumio User';
  END IF;
  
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
  
  -- Record winner (now includes winner_name)
  INSERT INTO public.raffle_winners (
    raffle_id, winner_wallet, winner_name, ticket_count, total_entries, prize_description
  ) VALUES (
    p_raffle_id, 
    v_winner.user_wallet,
    v_winner_name,
    v_winner.ticket_count, 
    v_total_tickets,
    v_raffle.prize_description
  );
  
  RETURN json_build_object(
    'success', true,
    'winner', v_winner.user_wallet,
    'winner_name', v_winner_name,
    'ticket_count', v_winner.ticket_count,
    'total_tickets', v_total_tickets,
    'win_probability', round((v_winner.ticket_count::numeric / v_total_tickets * 100), 2)
  );
END;
$$;
