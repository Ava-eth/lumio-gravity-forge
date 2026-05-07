
-- Add safety columns to lp_migration_claims
ALTER TABLE public.lp_migration_claims
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'reserved',
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS signature text,
  ADD COLUMN IF NOT EXISTS lp_amount_wei text,
  ADD COLUMN IF NOT EXISTS contract_address text,
  ADD COLUMN IF NOT EXISTS chain_id integer,
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;

-- Constrain status values
DO $$ BEGIN
  ALTER TABLE public.lp_migration_claims
    ADD CONSTRAINT lp_migration_claims_status_chk
    CHECK (status IN ('reserved','confirmed','expired','failed'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Backfill: existing rows with tx_hash are confirmed, otherwise expired
UPDATE public.lp_migration_claims
  SET status = CASE WHEN tx_hash IS NOT NULL THEN 'confirmed' ELSE 'expired' END
  WHERE status = 'reserved' AND created_at < now() - interval '1 hour';

-- Unique nonce per wallet (prevents replay/duplicate signing)
CREATE UNIQUE INDEX IF NOT EXISTS lp_migration_claims_wallet_nonce_uidx
  ON public.lp_migration_claims (wallet_address, nonce);

CREATE INDEX IF NOT EXISTS lp_migration_claims_status_idx
  ON public.lp_migration_claims (status, expires_at);

-- SIWE-style challenge table
CREATE TABLE IF NOT EXISTS public.lp_migration_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address text NOT NULL,
  nonce text NOT NULL UNIQUE,
  message text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
  used boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS lp_migration_challenges_wallet_idx
  ON public.lp_migration_challenges (wallet_address, used, expires_at);

ALTER TABLE public.lp_migration_challenges ENABLE ROW LEVEL SECURITY;

-- Only edge functions (service role) touch this table
DO $$ BEGIN
  CREATE POLICY "service role only"
    ON public.lp_migration_challenges
    FOR ALL
    USING (false)
    WITH CHECK (false);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Function: expire stale reservations and refund LP
CREATE OR REPLACE FUNCTION public.expire_lp_migration_reservations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
  expired_count integer := 0;
BEGIN
  FOR r IN
    SELECT id, wallet_address, lp_spent
    FROM public.lp_migration_claims
    WHERE status = 'reserved'
      AND expires_at IS NOT NULL
      AND expires_at < now()
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.lp_migration_claims
      SET status = 'expired'
      WHERE id = r.id;

    UPDATE public.lp_balances
      SET balance = balance + r.lp_spent::int,
          total_spent = GREATEST(0, total_spent - r.lp_spent::int)
      WHERE user_wallet = r.wallet_address;

    INSERT INTO public.lp_transactions (
      user_wallet, lp_amount, transaction_type, status
    ) VALUES (
      r.wallet_address, r.lp_spent::int, 'migration_refund', 'completed'
    );

    expired_count := expired_count + 1;
  END LOOP;

  RETURN expired_count;
END;
$$;
