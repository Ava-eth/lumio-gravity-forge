-- Update verification requirements:
-- Changed: collections_deployed from 5 to 1
-- Added: 30% of first collection's supply must be minted

-- Create a function to calculate mint percentage for a user's FIRST deployed collection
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

  -- If no collection found, return 0
  IF v_max_supply IS NULL OR v_max_supply = 0 THEN
    RETURN 0;
  END IF;

  v_percentage = ROUND((v_total_minted::NUMERIC / v_max_supply) * 100, 2);
  RETURN v_percentage;
END;
$function$;

-- Update the verification requirements function
-- New requirements:
-- 1. Profile completed (display name, avatar, banner)
-- 2. Galxe Passport verified
-- 3. At least 1 collection deployed (reduced from 5)
-- 4. Discord account connected
-- 5. At least 30% of FIRST collection's supply minted (NEW)

CREATE OR REPLACE FUNCTION public.check_verification_requirements()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_user_id UUID;
  v_mint_percentage NUMERIC;
BEGIN
  -- Update profile_completed status
  NEW.profile_completed = (
    NEW.display_name IS NOT NULL AND NEW.display_name != '' AND
    NEW.avatar_url IS NOT NULL AND NEW.avatar_url != '' AND
    NEW.banner_url IS NOT NULL AND NEW.banner_url != ''
  );
  
  -- Only UPGRADE to verified, never downgrade
  -- Once a user is verified, they stay verified unless manually changed
  IF (OLD.is_verified_creator = false OR OLD.is_verified_creator IS NULL) THEN
    -- Get user id for mint percentage calculation
    v_user_id = NEW.id;
    
    -- Only check mint percentage if user has deployed at least 1 collection
    IF NEW.collections_deployed >= 1 THEN
      v_mint_percentage = public.get_user_first_collection_mint_percentage(v_user_id);
    ELSE
      v_mint_percentage = 0;
    END IF;
    
    -- Check if all 5 verification requirements are met:
    -- 1. Profile complete (display_name, avatar_url, banner_url)
    -- 2. Galxe Passport verified
    -- 3. At least 1 collection deployed (reduced from 5)
    -- 4. Discord account connected
    -- 5. At least 30% of first collection's supply minted (NEW)
    IF NEW.profile_completed = true 
       AND NEW.galxe_passport_verified = true 
       AND NEW.collections_deployed >= 1 
       AND NEW.discord_username IS NOT NULL 
       AND NEW.discord_id IS NOT NULL
       AND v_mint_percentage >= 30 THEN
      NEW.is_verified_creator = true;
      NEW.verification_date = now();
      
      -- Log verification
      RAISE NOTICE 'User % verified as creator (first collection mint percentage: %)', NEW.wallet_address, v_mint_percentage;
    END IF;
  END IF;
  -- If already verified, keep verified status (no ELSE clause to reset)
  
  RETURN NEW;
END;
$function$;

-- Add comment explaining the new requirements
COMMENT ON FUNCTION public.check_verification_requirements() IS 
'Checks if user meets all 5 verification requirements: profile complete, Galxe passport verified, 1+ collection deployed (reduced from 5), Discord linked, and 30% of first collection minted';

-- Add comment for the helper function
COMMENT ON FUNCTION public.get_user_first_collection_mint_percentage(UUID) IS 
'Calculates the mint percentage of a user''s first deployed collection (total_minted / max_supply * 100)';

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.get_user_first_collection_mint_percentage(UUID) TO anon;
GRANT EXECUTE ON FUNCTION public.get_user_first_collection_mint_percentage(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_first_collection_mint_percentage(UUID) TO service_role;
