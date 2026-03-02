-- =====================================================
-- PROVABLY FAIR RAFFLE SYSTEM UPGRADE
-- Uses Gravity Chain block hash as verifiable random seed
-- SHA256(block_hash || raffle_id) → deterministic winner selection
-- Anyone can verify by checking the same block hash on Gravity Explorer
-- =====================================================

-- Add verification columns to raffles
ALTER TABLE public.raffles 
  ADD COLUMN IF NOT EXISTS random_seed TEXT,
  ADD COLUMN IF NOT EXISTS random_block_number BIGINT;

-- Add verification columns to raffle_winners
ALTER TABLE public.raffle_winners 
  ADD COLUMN IF NOT EXISTS random_seed TEXT,
  ADD COLUMN IF NOT EXISTS random_block_number BIGINT;

-- Ensure pgcrypto is available for SHA256
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Drop old 1-param version to avoid ambiguity
DROP FUNCTION IF EXISTS public.pick_raffle_winner(UUID);

-- =====================================================
-- PROVABLY FAIR WINNER SELECTION
-- 
-- How it works:
--   1. Admin fetches latest Gravity Chain block (number + hash)
--   2. Function computes: SHA256(block_hash + "|" + raffle_id)
--   3. First 6 bytes of the hash → random index mod total_tickets
--   4. Walks entries in deterministic order (sorted by wallet ASC)
--   5. Selects winner at the random index position
--
-- Verification:
--   - Block hash is publicly verifiable on explorer.gravity.xyz
--   - SHA256 is deterministic — same inputs always yield same output
--   - Stored in raffles + raffle_winners tables for audit
-- =====================================================
CREATE OR REPLACE FUNCTION public.pick_raffle_winner(
  p_raffle_id UUID,
  p_block_hash TEXT DEFAULT NULL,
  p_block_number BIGINT DEFAULT NULL
)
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
  v_random_bytes BYTEA;
  v_seed_hex TEXT;
  v_random_value BIGINT;
  v_method TEXT;
BEGIN
  -- Get raffle
  SELECT * INTO v_raffle FROM public.raffles WHERE id = p_raffle_id;
  
  IF v_raffle IS NULL THEN
    RETURN json_build_object('success', false, 'reason', 'Raffle not found');
  END IF;
  
  IF v_raffle.status != 'ended' AND v_raffle.status != 'active' THEN
    RETURN json_build_object('success', false, 'reason', 'Raffle must be ended or active to pick winner');
  END IF;
  
  IF v_raffle.winner_wallet IS NOT NULL THEN
    RETURN json_build_object('success', false, 'reason', 'Winner already selected for this raffle');
  END IF;
  
  -- Get total tickets
  SELECT COALESCE(SUM(ticket_count), 0) INTO v_total_tickets
  FROM public.raffle_entries
  WHERE raffle_id = p_raffle_id AND ticket_count > 0;
  
  IF v_total_tickets = 0 THEN
    RETURN json_build_object('success', false, 'reason', 'No participants in this raffle');
  END IF;
  
  -- Generate random index using block hash (provably fair) or fallback
  IF p_block_hash IS NOT NULL AND length(p_block_hash) > 10 THEN
    -- Provably fair: SHA256(block_hash + "|" + raffle_id)
    v_random_bytes := digest(p_block_hash || '|' || p_raffle_id::text, 'sha256');
    v_seed_hex := encode(v_random_bytes, 'hex');
    
    -- Extract 6 bytes (48 bits) for sufficient range
    v_random_value := (
      get_byte(v_random_bytes, 0)::bigint * 1099511627776 +
      get_byte(v_random_bytes, 1)::bigint * 4294967296 +
      get_byte(v_random_bytes, 2)::bigint * 16777216 +
      get_byte(v_random_bytes, 3)::bigint * 65536 +
      get_byte(v_random_bytes, 4)::bigint * 256 +
      get_byte(v_random_bytes, 5)::bigint
    );
    v_random_ticket := (v_random_value % v_total_tickets)::integer;
    v_method := 'gravity-block-hash';
  ELSE
    -- Fallback: PostgreSQL random() (not verifiable)
    v_random_ticket := floor(random() * v_total_tickets)::INTEGER;
    v_seed_hex := 'fallback-random';
    v_method := 'server-random';
  END IF;
  
  -- Walk through entries in deterministic order to find winner
  FOR v_entry IN
    SELECT * FROM public.raffle_entries
    WHERE raffle_id = p_raffle_id AND ticket_count > 0
    ORDER BY user_wallet ASC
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
  
  IF v_winner_name IS NULL THEN
    v_winner_name := 'Lumio User';
  END IF;
  
  -- Update raffle with winner and verification data
  UPDATE public.raffles
  SET 
    winner_wallet = v_winner.user_wallet,
    winner_ticket_count = v_winner.ticket_count,
    status = 'completed',
    claim_status = 'pending',
    claim_deadline = NOW() + INTERVAL '7 hours',
    random_seed = p_block_hash,
    random_block_number = p_block_number,
    updated_at = NOW()
  WHERE id = p_raffle_id;
  
  -- Record winner with verification data
  INSERT INTO public.raffle_winners (
    raffle_id, winner_wallet, winner_name, ticket_count, total_entries, 
    prize_description, random_seed, random_block_number
  ) VALUES (
    p_raffle_id, 
    v_winner.user_wallet,
    v_winner_name,
    v_winner.ticket_count, 
    v_total_tickets,
    v_raffle.prize_description,
    p_block_hash,
    p_block_number
  );
  
  RETURN json_build_object(
    'success', true,
    'winner', v_winner.user_wallet,
    'winner_name', v_winner_name,
    'ticket_count', v_winner.ticket_count,
    'total_tickets', v_total_tickets,
    'win_probability', round((v_winner.ticket_count::numeric / v_total_tickets * 100), 2),
    'verification', json_build_object(
      'method', v_method,
      'block_hash', p_block_hash,
      'block_number', p_block_number,
      'seed_hash', v_seed_hex,
      'winning_index', v_random_ticket,
      'total_tickets', v_total_tickets
    )
  );
END;
$$;

-- Grant execution rights
GRANT EXECUTE ON FUNCTION public.pick_raffle_winner(UUID, TEXT, BIGINT) TO authenticated;
