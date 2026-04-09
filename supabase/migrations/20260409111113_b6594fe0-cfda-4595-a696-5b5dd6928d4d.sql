
-- LP Migration config (singleton row pattern)
CREATE TABLE public.lp_migration_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  presale_project_id uuid REFERENCES public.launchpad_projects(id) ON DELETE SET NULL,
  gravity_contract_address text,
  monad_contract_address text,
  token_address_gravity text,
  token_address_monad text,
  token_symbol text DEFAULT 'TOKEN',
  token_decimals int DEFAULT 18,
  exchange_rate numeric NOT NULL DEFAULT 1,
  max_claim_per_wallet numeric DEFAULT 0,
  oracle_signer_address text,
  is_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lp_migration_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view migration config"
  ON public.lp_migration_config FOR SELECT
  USING (true);

CREATE POLICY "Only admins can modify migration config"
  ON public.lp_migration_config FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_wallets
      WHERE wallet_address = current_setting('request.jwt.claims', true)::json->>'sub'
    )
  );

-- Insert default row
INSERT INTO public.lp_migration_config (exchange_rate, is_enabled)
VALUES (1, false);

-- LP Migration claims tracking
CREATE TABLE public.lp_migration_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address text NOT NULL,
  lp_spent numeric NOT NULL DEFAULT 0,
  tokens_received numeric NOT NULL DEFAULT 0,
  chain text NOT NULL CHECK (chain IN ('gravity', 'monad')),
  tx_hash text,
  nonce bigint NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_lp_migration_claims_nonce ON public.lp_migration_claims(wallet_address, nonce);

ALTER TABLE public.lp_migration_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view claims"
  ON public.lp_migration_claims FOR SELECT
  USING (true);

CREATE POLICY "Claims created via service role"
  ON public.lp_migration_claims FOR INSERT
  WITH CHECK (true);

-- Trigger for updated_at on config
CREATE TRIGGER update_lp_migration_config_updated_at
  BEFORE UPDATE ON public.lp_migration_config
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
