
-- ============================================================
-- GAMES LP API: sessions, API keys, and atomic balance ops
-- ============================================================

-- 1. Game sessions (wagers, bets, purchases with payout)
CREATE TABLE IF NOT EXISTS public.game_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id text NOT NULL,
  user_wallet text NOT NULL,
  session_type text NOT NULL CHECK (session_type IN ('purchase','wager','bet')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','won','lost','refunded','settled')),
  wager_lp integer NOT NULL DEFAULT 0 CHECK (wager_lp >= 0),
  payout_lp integer NOT NULL DEFAULT 0 CHECK (payout_lp >= 0),
  multiplier numeric(10,4),
  idempotency_key text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  api_key_id uuid,
  opened_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS game_sessions_idem_key
  ON public.game_sessions(game_id, idempotency_key);
CREATE INDEX IF NOT EXISTS game_sessions_wallet_idx
  ON public.game_sessions(lower(user_wallet), opened_at DESC);
CREATE INDEX IF NOT EXISTS game_sessions_game_idx
  ON public.game_sessions(game_id, opened_at DESC);

ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Players read own sessions"
  ON public.game_sessions FOR SELECT
  USING (lower(user_wallet) = lower(coalesce(current_setting('request.jwt.claims', true)::json->>'wallet_address','')));

CREATE POLICY "Public can read aggregate sessions"
  ON public.game_sessions FOR SELECT
  USING (true);

-- 2. API keys for external games
CREATE TABLE IF NOT EXISTS public.game_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  game_id text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  key_prefix text NOT NULL,
  allowed_origins text[] DEFAULT ARRAY[]::text[],
  is_active boolean NOT NULL DEFAULT true,
  rate_limit_per_minute integer NOT NULL DEFAULT 120,
  last_used_at timestamptz,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.game_api_keys ENABLE ROW LEVEL SECURITY;

-- Admin-only management (uses existing has_role pattern if present, otherwise admin_wallets check)
CREATE POLICY "Admins manage api keys"
  ON public.game_api_keys FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.admin_wallets aw
    WHERE lower(aw.wallet_address) = lower(coalesce(current_setting('request.jwt.claims', true)::json->>'wallet_address',''))
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.admin_wallets aw
    WHERE lower(aw.wallet_address) = lower(coalesce(current_setting('request.jwt.claims', true)::json->>'wallet_address',''))
  ));

-- 3. Allow new transaction types
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name='lp_transactions' AND constraint_name='lp_transactions_transaction_type_check'
  ) THEN
    ALTER TABLE public.lp_transactions DROP CONSTRAINT lp_transactions_transaction_type_check;
  END IF;
END$$;

ALTER TABLE public.lp_transactions
  ADD CONSTRAINT lp_transactions_transaction_type_check
  CHECK (transaction_type IN (
    'mint','purchase','spend','reward','migration','migration_refund',
    'raffle','airdrop','adjustment',
    'game_purchase','game_wager','game_win','game_refund'
  ));

-- 4. Atomic debit (purchase or wager)
CREATE OR REPLACE FUNCTION public.game_lp_debit(
  p_wallet text,
  p_amount integer,
  p_type text,
  p_reference text,
  p_game_id text
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet text := lower(p_wallet);
  v_balance integer;
BEGIN
  IF p_amount <= 0 THEN RAISE EXCEPTION 'amount must be positive'; END IF;
  IF p_type NOT IN ('game_purchase','game_wager') THEN
    RAISE EXCEPTION 'invalid debit type: %', p_type;
  END IF;

  INSERT INTO public.lp_balances(user_wallet, balance, total_earned, total_spent)
  VALUES (v_wallet, 0, 0, 0)
  ON CONFLICT (user_wallet) DO NOTHING;

  SELECT balance INTO v_balance
  FROM public.lp_balances
  WHERE user_wallet = v_wallet
  FOR UPDATE;

  IF v_balance < p_amount THEN
    RAISE EXCEPTION 'insufficient LP balance: have %, need %', v_balance, p_amount;
  END IF;

  UPDATE public.lp_balances
  SET balance = balance - p_amount,
      total_spent = total_spent + p_amount,
      updated_at = now()
  WHERE user_wallet = v_wallet;

  INSERT INTO public.lp_transactions(
    user_wallet, transaction_type, lp_amount, status, external_reference_id, collection_address
  ) VALUES (
    v_wallet, p_type, p_amount, 'completed', p_reference, p_game_id
  );

  RETURN v_balance - p_amount;
END$$;

-- 5. Atomic credit (winnings or refund)
CREATE OR REPLACE FUNCTION public.game_lp_credit(
  p_wallet text,
  p_amount integer,
  p_type text,
  p_reference text,
  p_game_id text
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet text := lower(p_wallet);
  v_balance integer;
BEGIN
  IF p_amount <= 0 THEN RAISE EXCEPTION 'amount must be positive'; END IF;
  IF p_type NOT IN ('game_win','game_refund') THEN
    RAISE EXCEPTION 'invalid credit type: %', p_type;
  END IF;

  INSERT INTO public.lp_balances(user_wallet, balance, total_earned, total_spent)
  VALUES (v_wallet, 0, 0, 0)
  ON CONFLICT (user_wallet) DO NOTHING;

  UPDATE public.lp_balances
  SET balance = balance + p_amount,
      total_earned = CASE WHEN p_type='game_win' THEN total_earned + p_amount ELSE total_earned END,
      updated_at = now()
  WHERE user_wallet = v_wallet
  RETURNING balance INTO v_balance;

  INSERT INTO public.lp_transactions(
    user_wallet, transaction_type, lp_amount, status, external_reference_id, collection_address
  ) VALUES (
    v_wallet, p_type, p_amount, 'completed', p_reference, p_game_id
  );

  RETURN v_balance;
END$$;

-- 6. Open a wager session (debits LP, idempotent)
CREATE OR REPLACE FUNCTION public.game_open_wager(
  p_wallet text,
  p_game_id text,
  p_wager integer,
  p_idempotency_key text,
  p_session_type text DEFAULT 'wager',
  p_metadata jsonb DEFAULT '{}'::jsonb,
  p_api_key_id uuid DEFAULT NULL
) RETURNS public.game_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.game_sessions;
BEGIN
  -- Idempotency: return existing session if already created
  SELECT * INTO v_session FROM public.game_sessions
  WHERE game_id = p_game_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN RETURN v_session; END IF;

  IF p_wager > 0 THEN
    PERFORM public.game_lp_debit(p_wallet, p_wager, 'game_wager', p_idempotency_key, p_game_id);
  END IF;

  INSERT INTO public.game_sessions(
    game_id, user_wallet, session_type, status, wager_lp, idempotency_key, metadata, api_key_id
  ) VALUES (
    p_game_id, lower(p_wallet), p_session_type,
    CASE WHEN p_session_type='purchase' THEN 'settled' ELSE 'open' END,
    p_wager, p_idempotency_key, p_metadata, p_api_key_id
  )
  RETURNING * INTO v_session;

  RETURN v_session;
END$$;

-- 7. Settle a wager (won/lost)
CREATE OR REPLACE FUNCTION public.game_settle_wager(
  p_session_id uuid,
  p_outcome text,
  p_payout integer DEFAULT 0,
  p_multiplier numeric DEFAULT NULL
) RETURNS public.game_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.game_sessions;
BEGIN
  IF p_outcome NOT IN ('won','lost') THEN
    RAISE EXCEPTION 'outcome must be won or lost';
  END IF;

  SELECT * INTO v_session FROM public.game_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'session not found'; END IF;
  IF v_session.status <> 'open' THEN RETURN v_session; END IF;

  IF p_outcome = 'won' AND p_payout > 0 THEN
    PERFORM public.game_lp_credit(
      v_session.user_wallet, p_payout, 'game_win',
      'settle:' || v_session.id::text, v_session.game_id
    );
  END IF;

  UPDATE public.game_sessions
  SET status = p_outcome,
      payout_lp = COALESCE(p_payout, 0),
      multiplier = p_multiplier,
      settled_at = now()
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  RETURN v_session;
END$$;

-- 8. Refund an open wager
CREATE OR REPLACE FUNCTION public.game_refund_wager(
  p_session_id uuid
) RETURNS public.game_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.game_sessions;
BEGIN
  SELECT * INTO v_session FROM public.game_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'session not found'; END IF;
  IF v_session.status <> 'open' THEN RETURN v_session; END IF;

  IF v_session.wager_lp > 0 THEN
    PERFORM public.game_lp_credit(
      v_session.user_wallet, v_session.wager_lp, 'game_refund',
      'refund:' || v_session.id::text, v_session.game_id
    );
  END IF;

  UPDATE public.game_sessions
  SET status = 'refunded', settled_at = now()
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  RETURN v_session;
END$$;

-- Lock down direct execution (only edge function uses service role)
REVOKE ALL ON FUNCTION public.game_lp_debit(text,integer,text,text,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.game_lp_credit(text,integer,text,text,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.game_open_wager(text,text,integer,text,text,jsonb,uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.game_settle_wager(uuid,text,integer,numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.game_refund_wager(uuid) FROM PUBLIC, anon, authenticated;
