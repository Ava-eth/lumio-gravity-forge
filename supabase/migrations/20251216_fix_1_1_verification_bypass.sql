-- Fix verification to exclude 1/1 collections from 30% mint requirement
-- The intent is to verify creators who successfully launch and sell collections
-- 1/1 collections with max_supply=1 automatically get 100% when minting the single NFT
-- This defeats the purpose of the 30% requirement

-- Update the mint percentage calculation to require minimum max_supply
CREATE OR REPLACE FUNCTION public.get_user_first_collection_mint_percentage(p_user_id UUID)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_total_minted BIGINT;
  v_max_supply BIGINT;
  v_percentage NUMERIC;
BEGIN
  -- Get the first deployed collection (ordered by deployed_at)
  SELECT 
    COALESCE(total_minted, 0),
    COALESCE(max_supply, 0)
  INTO v_total_minted, v_max_supply
  FROM user_contracts
  WHERE user_id = p_user_id
  ORDER BY deployed_at ASC
  LIMIT 1;

  -- If no collection found OR max_supply is less than 10 (excludes 1/1s and very small editions)
  -- return 0 to fail the verification check
  IF v_max_supply IS NULL OR v_max_supply < 10 THEN
    RETURN 0;
  END IF;

  v_percentage = ROUND((v_total_minted::NUMERIC / v_max_supply) * 100, 2);
  RETURN v_percentage;
END;
$function$;

-- Update comment to reflect the new minimum
COMMENT ON FUNCTION public.get_user_first_collection_mint_percentage(UUID) IS 
'Calculates the mint percentage of a user''s first deployed collection (total_minted / max_supply * 100). Returns 0 if max_supply < 10 to exclude 1/1 and very small editions from gaming the system.';

-- Log the change
DO $$
BEGIN
  RAISE NOTICE 'Updated verification: First collection must have max_supply >= 10 to count toward 30%% mint requirement';
END $$;
