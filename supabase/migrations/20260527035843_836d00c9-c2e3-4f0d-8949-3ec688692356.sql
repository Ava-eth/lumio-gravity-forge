
ALTER TABLE public.lp_migration_config
  ADD COLUMN IF NOT EXISTS holder_gate_token_address text,
  ADD COLUMN IF NOT EXISTS holder_gate_token_symbol text,
  ADD COLUMN IF NOT EXISTS holder_gate_token_decimals integer DEFAULT 18,
  ADD COLUMN IF NOT EXISTS holder_gate_min_balance numeric DEFAULT 0;
