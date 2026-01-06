-- Add constraint to enforce minimum LP cost of 200 when LP minting is enabled
-- This prevents LP farming: users earn 100 LP per mint, so cost must be > 100

-- First, update any existing records with lp_cost < 200 where lp_minting_enabled is true
UPDATE public.user_contracts
SET lp_cost = 200
WHERE lp_minting_enabled = TRUE AND lp_cost < 200;

-- Add a check constraint to enforce minimum 200 LP when LP minting is enabled
-- Note: We allow 0 when LP minting is disabled (for when feature is off)
ALTER TABLE public.user_contracts
DROP CONSTRAINT IF EXISTS check_lp_cost_minimum;

ALTER TABLE public.user_contracts
ADD CONSTRAINT check_lp_cost_minimum
CHECK (
  (lp_minting_enabled = FALSE) OR 
  (lp_minting_enabled = TRUE AND lp_cost >= 200)
);

-- Update the column comment
COMMENT ON COLUMN public.user_contracts.lp_cost IS 'LP cost per mint when LP minting is enabled. Minimum 200 LP to prevent farming (users earn 100 LP per mint).';
