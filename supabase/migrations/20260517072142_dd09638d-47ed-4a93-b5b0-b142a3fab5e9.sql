ALTER TABLE public.lp_migration_config 
ADD COLUMN IF NOT EXISTS migration_fee_lp numeric NOT NULL DEFAULT 2000;

COMMENT ON COLUMN public.lp_migration_config.migration_fee_lp IS 'LP amount deducted as platform fee on every migration claim. Only (lp_amount - fee) converts to tokens.';