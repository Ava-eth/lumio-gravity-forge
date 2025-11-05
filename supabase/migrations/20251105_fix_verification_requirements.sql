-- ============================================================================
-- FIX VERIFICATION REQUIREMENTS
-- ============================================================================
-- This migration fixes the verification trigger to check for correct requirements:
-- 1. Profile complete (display_name, avatar_url, banner_url)
-- 2. Galxe Passport verified
-- 3. At least 1 collection deployed (NOT 5)
-- 4. Discord username linked
-- ============================================================================

-- Drop existing trigger
DROP TRIGGER IF EXISTS check_verification_trigger ON users;
DROP TRIGGER IF EXISTS update_creator_verification ON users;
DROP TRIGGER IF EXISTS update_creator_verification_trigger ON users;
DROP TRIGGER IF EXISTS insert_creator_verification_trigger ON users;

-- Recreate the verification function with correct requirements
CREATE OR REPLACE FUNCTION public.check_verification_requirements()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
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
    -- Check if all 4 verification requirements are met:
    -- 1. Profile complete (display_name, avatar_url, banner_url)
    -- 2. Galxe Passport verified
    -- 3. At least 1 collection deployed
    -- 4. Discord username linked
    IF NEW.profile_completed = true 
       AND NEW.galxe_passport_verified = true 
       AND NEW.collections_deployed >= 1 
       AND NEW.discord_username IS NOT NULL 
       AND NEW.discord_username != '' THEN
      NEW.is_verified_creator = true;
      NEW.verification_date = now();
      
      -- Log verification
      RAISE NOTICE 'User % verified as creator', NEW.wallet_address;
    END IF;
  END IF;
  -- If already verified, keep verified status (no ELSE clause to reset)
  
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.check_verification_requirements() IS
'Checks if user meets all 4 verification requirements: profile complete, Galxe passport verified, 1+ collection deployed, Discord linked';

-- Attach trigger to users table
CREATE TRIGGER check_verification_trigger
  BEFORE INSERT OR UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION public.check_verification_requirements();

-- Log the change
DO $$
BEGIN
  RAISE NOTICE 'Verification requirements updated: 1. Profile complete 2. Galxe passport 3. 1+ collection 4. Discord linked';
END $$;
