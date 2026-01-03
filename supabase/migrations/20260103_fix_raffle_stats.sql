-- =====================================================
-- FIX RAFFLE STATS QUERY - Column name mismatch
-- The summary query was using 'ticket_count' but column is 'tickets_bought'
-- =====================================================

-- Fix the get_lp_raffle_summary function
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
  
  -- FIXED: Using tickets_bought instead of ticket_count
  SELECT 
    COALESCE(SUM(tickets_bought), 0) as total_tickets,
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
      'claim_status', v_raffle.claim_status,
      'banner_image_url', v_raffle.banner_image_url,
      'prize_image_url', v_raffle.prize_image_url,
      'prize_description', v_raffle.prize_description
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

-- Fix the get_raffle_participants function to also use lp_raffle_tickets
CREATE OR REPLACE FUNCTION public.get_raffle_participants(p_raffle_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_participants JSON;
  v_stats RECORD;
BEGIN
  -- Get participant list aggregated from lp_raffle_tickets
  SELECT json_agg(
    json_build_object(
      'wallet', user_wallet,
      'tickets', total_tickets,
      'last_active', last_purchase
    ) ORDER BY total_tickets DESC
  ) INTO v_participants
  FROM (
    SELECT 
      user_wallet,
      SUM(tickets_bought) as total_tickets,
      MAX(purchased_at) as last_purchase
    FROM public.lp_raffle_tickets
    WHERE raffle_id = p_raffle_id
    GROUP BY user_wallet
    HAVING SUM(tickets_bought) > 0
  ) aggregated;
  
  -- Get stats
  SELECT 
    COALESCE(SUM(tickets_bought), 0) as total_tickets,
    COUNT(DISTINCT user_wallet) as unique_participants,
    COALESCE(MAX(user_totals.total), 0) as max_tickets
  INTO v_stats
  FROM public.lp_raffle_tickets
  LEFT JOIN (
    SELECT user_wallet, SUM(tickets_bought) as total
    FROM public.lp_raffle_tickets
    WHERE raffle_id = p_raffle_id
    GROUP BY user_wallet
  ) user_totals USING (user_wallet)
  WHERE lp_raffle_tickets.raffle_id = p_raffle_id;
  
  RETURN json_build_object(
    'participants', COALESCE(v_participants, '[]'::json),
    'total_tickets', v_stats.total_tickets,
    'unique_participants', v_stats.unique_participants,
    'top_holder_tickets', v_stats.max_tickets
  );
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.get_lp_raffle_summary(UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_raffle_participants(UUID) TO authenticated, anon;
